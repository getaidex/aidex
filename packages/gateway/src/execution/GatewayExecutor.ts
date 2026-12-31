import { createExecutionId } from '@aidex/core';
import type { Prompt, ProviderResponse } from '@aidex/core';
import {
  AbortedError,
  ProviderAuthenticationError,
  ProviderError,
  ProviderInvalidRequestError,
  TimeoutError,
} from '@aidex/providers/contracts';
import { composeGuardrails, type Guardrail, type GuardrailWarning } from '@aidex/guardrails';
import type { ObservabilityBus } from '@aidex/observability';
import type { RoutingCandidate } from '../routing/types.js';
import type { AttemptRecord, RoutingTrace } from '../observability/RoutingTrace.js';
import { toAttemptMetadata, toRoutingDecisionMetadata } from '../observability/RoutingTrace.js';
import { GatewayExhaustedError, GuardrailDeniedError, NoCapableCandidateError } from './errors.js';
import type {
  GatewayExecuteParams,
  GatewayExecuteWithGuardrailsResult,
  GatewayExecutorAttempt,
  GatewayExecutorConfig,
} from './types.js';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * An auth failure on one connection says nothing about another connection's
 * credentials, and an invalid request will be invalid against every
 * candidate — retrying or falling back on either would just spend money to
 * fail again. Every other ProviderError (rate limit, unavailable,
 * unsupported content, etc.) is fallback-eligible.
 */
function isFallbackEligible(error: ProviderError): boolean {
  return !(error instanceof ProviderAuthenticationError || error instanceof ProviderInvalidRequestError);
}

/**
 * Combines the caller's own AbortSignal (if any) with a timer for
 * options.timeout into one signal that fires once for the *whole* loop —
 * not reset per attempt/retry/fallback candidate. Mirrors
 * @aidex/providers' withTimeoutSignal, reimplemented locally since that
 * package exports only the AbortedError/TimeoutError classes, not the
 * helper functions.
 */
function createLoopSignal(
  callerSignal: AbortSignal | undefined,
  timeoutMs: number | undefined
): { readonly signal: AbortSignal | undefined; readonly cleanup: () => void } {
  if (timeoutMs === undefined) {
    return { signal: callerSignal, cleanup: () => {} };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new TimeoutError(timeoutMs)), timeoutMs);
  const onCallerAbort = (): void => {
    clearTimeout(timer);
    controller.abort(callerSignal?.reason);
  };
  callerSignal?.addEventListener('abort', onCallerAbort);

  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer);
      callerSignal?.removeEventListener('abort', onCallerAbort);
    },
  };
}

/**
 * Races `promise` against `signal` so the loop stops the moment the signal
 * fires, even if the resolved Provider itself doesn't honor AbortSignal —
 * resolveProvider is caller-supplied and may return any implementation.
 * Mirrors @aidex/providers' rejectOnAbort for the same reason
 * createLoopSignal mirrors withTimeoutSignal: not exported for reuse.
 */
function raceAgainstSignal<T>(promise: Promise<T>, signal: AbortSignal | undefined): Promise<T> {
  if (!signal) {
    return promise;
  }
  if (signal.aborted) {
    return Promise.reject(signal.reason instanceof TimeoutError ? signal.reason : new AbortedError());
  }

  return new Promise<T>((resolve, reject) => {
    const onAbort = (): void => reject(signal.reason instanceof TimeoutError ? signal.reason : new AbortedError());
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      },
      (error: unknown) => {
        signal.removeEventListener('abort', onAbort);
        reject(error);
      }
    );
  });
}

/**
 * Runs `guardrails` (via @aidex/guardrails' own composeGuardrails — never
 * reimplemented here) against `subject`, throwing GuardrailDeniedError on
 * the first deny. Undefined/empty guardrails is a no-op pass-through, so
 * omitting input/outputGuardrails behaves exactly like no guardrails were
 * ever configured. When `bus` is supplied, a deny emits a 'guardrail'
 * observability event — synchronously, before the throw — carrying only
 * executionId/stage/code (never the guardrail's own free-form `reason`,
 * never the denied subject itself; see GuardrailDenialMetadata). Omitting
 * `bus` behaves exactly as before this event existed: no event, same
 * thrown error.
 */
async function applyGuardrails<T>(
  guardrails: readonly Guardrail<T>[] | undefined,
  subject: T,
  executionId: string,
  stage: 'input' | 'output',
  bus: ObservabilityBus | undefined
): Promise<{ readonly value: T; readonly warnings: readonly GuardrailWarning[] }> {
  if (!guardrails || guardrails.length === 0) {
    return { value: subject, warnings: [] };
  }

  const outcome = await composeGuardrails(guardrails, subject, { executionId, stage });
  if (outcome.result.decision === 'deny') {
    bus?.trackGuardrailDenial({ executionId, stage, ...(outcome.result.code ? { code: outcome.result.code } : {}) });
    throw new GuardrailDeniedError(outcome.result.reason, outcome.result.code);
  }
  return { value: outcome.value, warnings: outcome.warnings };
}

/**
 * Dispatches a request against ranked RoutingCandidates: retries the same
 * candidate per RetryPolicy, falls back to the next candidate per
 * FallbackPolicy once retries are exhausted or the error is fallback-
 * eligible, and stops immediately (no retry, no fallback) on an
 * auth/invalid-request error or on cancellation. Never resolves a
 * candidate to a connection itself — see GatewayExecutorConfig.resolveProvider.
 */
export class GatewayExecutor {
  constructor(private readonly config: GatewayExecutorConfig) {}

  async execute(params: GatewayExecuteParams): Promise<ProviderResponse> {
    if (params.candidates.length === 0) {
      throw new NoCapableCandidateError();
    }

    const executionId = params.options?.executionId ?? createExecutionId();
    const { signal, cleanup } = createLoopSignal(params.options?.signal, params.options?.timeout);

    try {
      return await this.runLoop(params, executionId, signal);
    } finally {
      cleanup();
    }
  }

  /**
   * Wraps execute() with the configured input/output guardrails — never
   * duplicated inline in execute() itself, so a caller that never
   * configures guardrails (or calls execute() directly) is completely
   * unaffected. Runs guardrails exactly once per Gateway request: input
   * guardrails before routing/dispatch even starts, output guardrails
   * once after the provider has already succeeded — never per retry or
   * fallback attempt, since the entire retry/fallback loop lives inside
   * execute(), between these two guardrail stages. A deny at either stage
   * throws GuardrailDeniedError — never a ProviderError, never something
   * the retry/fallback loop can see or act on, since an input deny never
   * reaches execute() at all and an output deny only runs after execute()
   * has already returned.
   */
  async executeWithGuardrails(params: GatewayExecuteParams): Promise<GatewayExecuteWithGuardrailsResult> {
    const executionId = params.options?.executionId ?? createExecutionId();

    const input = await applyGuardrails(
      this.config.inputGuardrails,
      params.prompt.content,
      executionId,
      'input',
      this.config.observability
    );

    const promptForExecution: Prompt = { ...params.prompt, content: input.value };
    // Forwarded explicitly so execute() reuses this exact id instead of
    // generating a second one — every event for this call correlates to
    // the one executionId resolved here, whether the caller supplied it
    // or not.
    const optionsForExecution = { ...params.options, executionId };
    const response = await this.execute({ ...params, prompt: promptForExecution, options: optionsForExecution });

    const output = await applyGuardrails(
      this.config.outputGuardrails,
      response.content,
      executionId,
      'output',
      this.config.observability
    );

    return {
      response: { ...response, content: output.value },
      warnings: [...input.warnings, ...output.warnings],
    };
  }

  private async runLoop(
    params: GatewayExecuteParams,
    executionId: string,
    signal: AbortSignal | undefined
  ): Promise<ProviderResponse> {
    const attempts: GatewayExecutorAttempt[] = [];
    const bus = this.config.observability;
    const attemptRecords: AttemptRecord[] = [];
    let remaining = [...params.candidates];
    let candidate = remaining.shift() as RoutingCandidate;
    let attemptNumber = 0;
    let selected: RoutingCandidate | undefined;

    const recordAttempt = (record: AttemptRecord, attempt: number): void => {
      attemptRecords.push(record);
      bus?.trackAttempt(toAttemptMetadata(record, executionId, attempt));
    };

    try {
      for (;;) {
        attemptNumber++;
        const provider = this.config.resolveProvider(candidate);
        const callOptions = { ...params.options, signal, timeout: undefined };
        const startedAtMs = Date.now();
        const startedAt = new Date(startedAtMs).toISOString();

        try {
          const response = await raceAgainstSignal(provider.generate(params.prompt, callOptions), signal);
          selected = candidate;
          recordAttempt(
            { candidate, outcome: 'success', durationMs: Date.now() - startedAtMs, startedAt },
            attemptNumber
          );
          return response;
        } catch (error) {
          if (error instanceof AbortedError) {
            throw error;
          }
          if (!(error instanceof ProviderError)) {
            throw error;
          }

          attempts.push({ candidate, error });
          const durationMs = Date.now() - startedAtMs;
          const errorType = error.name;
          const retryable = error.retryable;

          if (!isFallbackEligible(error)) {
            recordAttempt({ candidate, outcome: 'exhausted', errorType, retryable, durationMs, startedAt }, attemptNumber);
            throw new GatewayExhaustedError(attempts);
          }

          if (this.config.retryPolicy.shouldRetry(error, attemptNumber)) {
            recordAttempt({ candidate, outcome: 'retry', errorType, retryable, durationMs, startedAt }, attemptNumber);
            await sleep(this.config.retryPolicy.nextDelayMs(attemptNumber));
            continue;
          }

          const next = this.config.fallbackPolicy.nextCandidate(candidate, remaining, error);
          if (!next) {
            recordAttempt({ candidate, outcome: 'exhausted', errorType, retryable, durationMs, startedAt }, attemptNumber);
            throw new GatewayExhaustedError(attempts);
          }
          recordAttempt({ candidate, outcome: 'fallback', errorType, retryable, durationMs, startedAt }, attemptNumber);
          remaining = remaining.filter((c) => c !== next);
          candidate = next;
          attemptNumber = 0;
        }
      }
    } finally {
      if (bus) {
        const trace: RoutingTrace = {
          schemaVersion: 1,
          executionId,
          candidatesConsidered: params.candidates,
          attempts: attemptRecords,
          selected,
        };
        bus.trackRoutingDecision(toRoutingDecisionMetadata(trace));
      }
    }
  }
}
