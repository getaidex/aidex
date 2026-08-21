import type { AidexOptions, Prompt, Provider, ProviderResponse } from '@aidex/core';
import type { ProviderError } from '@aidex/providers';
import type { Guardrail, GuardrailWarning } from '@aidex/guardrails';
import type { RoutingCandidate } from '../routing/types.js';

/**
 * Same provider, same model, same request. `attempt` is the number of
 * attempts already made against the current candidate (1 after the first
 * failure) — shouldRetry/nextDelayMs are asked about the *next* attempt.
 * `ProviderError.retryable` (Milestone 2) is the canonical retryability
 * signal; a RetryPolicy decides *whether/when* to act on it, never
 * reclassifies it.
 */
export interface RetryPolicy {
  readonly maxAttempts: number;
  shouldRetry(error: ProviderError, attempt: number): boolean;
  nextDelayMs(attempt: number): number;
}

/**
 * Different provider and/or model — only ever consulted after retry is
 * exhausted or an error is fallback-eligible (GatewayExecutor itself keeps
 * auth/invalid-request errors from ever reaching this: "an invalid request
 * will be invalid against every candidate," "an auth failure on one
 * connection says nothing about another's credentials"). Returns undefined
 * when there is nothing left to try.
 */
export interface FallbackPolicy {
  nextCandidate(
    failed: RoutingCandidate,
    remaining: readonly RoutingCandidate[],
    error: ProviderError
  ): RoutingCandidate | undefined;
}

export interface GatewayExecutorAttempt {
  readonly candidate: RoutingCandidate;
  readonly error: ProviderError;
}

export interface GatewayExecutorConfig {
  readonly retryPolicy: RetryPolicy;
  readonly fallbackPolicy: FallbackPolicy;
  /**
   * Turns a selected RoutingCandidate into something callable. Deliberately
   * caller-supplied: RoutingCandidate carries only providerType+modelId
   * (Milestone 4 finding — @aidex/connections' Connection has no modelId
   * to correlate against), so @aidex/gateway does not depend on
   * @aidex/connections and never resolves a candidate itself.
   */
  readonly resolveProvider: (candidate: RoutingCandidate) => Provider;
  /**
   * Run once, before routing/dispatch even starts — never per retry or
   * fallback attempt (the retry/fallback loop is entirely self-contained
   * inside execute(), between these two guardrail stages). Operates on
   * the full multimodal Prompt.content union, matching what a Prompt
   * actually is. Only consulted by executeWithGuardrails(), never by
   * execute() itself. Omit for existing execute()-only behavior.
   */
  readonly inputGuardrails?: readonly Guardrail<Prompt['content']>[];
  /**
   * Run once, after the provider has already succeeded — operates on the
   * flattened ProviderResponse.content text surface (never the full
   * ContentPart union: a provider's response is always plain text at this
   * layer). Only consulted by executeWithGuardrails().
   */
  readonly outputGuardrails?: readonly Guardrail<string>[];
}

export interface GatewayExecuteParams {
  readonly candidates: readonly RoutingCandidate[];
  readonly prompt: Prompt;
  readonly options?: AidexOptions;
}

export interface GatewayExecuteWithGuardrailsResult {
  readonly response: ProviderResponse;
  /** Every warning collected from both input and output guardrails, in the order they were raised. */
  readonly warnings: readonly GuardrailWarning[];
}
