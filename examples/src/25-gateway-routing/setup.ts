/**
 * The composition every real application would write, split into three
 * independent demos — shared by index.ts (the runnable narration) and
 * GatewayRouting.test.ts, so both exercise identical wiring. Each demo
 * builds its own GatewayExecutor (never one mutable instance reused
 * across scenarios) so one scenario's scripted failure can never leak
 * into another's, mirroring how packages/gateway's own
 * GatewayExecutor.test.ts constructs a fresh executor per test case.
 *
 * Deterministic and fully offline throughout: StubProvider never touches
 * the network, the one scripted-failure provider below never touches the
 * network either, and every retry delay is forced to 0ms
 * (DefaultRetryPolicy({ baseDelayMs: 0 })) so retry/fallback timing never
 * makes a test slow or flaky.
 */
import type { Prompt, Provider, ProviderResponse } from '@aidex/core';
import { ProviderUnavailableError, StubProvider } from '@aidex/providers';
import { ModelCatalog } from '@aidex/catalog';
import {
  DefaultFallbackPolicy,
  DefaultRetryPolicy,
  DefaultRoutingPolicy,
  GatewayExecutor,
} from '@aidex/gateway';
import type { RoutingCandidate } from '@aidex/gateway';
import { SizeLimitGuardrail } from '@aidex/guardrails';
import { ObservabilityBus } from '@aidex/observability';

export const PRIMARY_CANDIDATE: RoutingCandidate = { providerType: 'stub-primary', modelId: 'stub-a' };
export const SECONDARY_CANDIDATE: RoutingCandidate = { providerType: 'stub-secondary', modelId: 'stub-b' };

export const SHORT_PROMPT: Prompt = { content: 'why is the sky blue?' };
export const GUARDRAIL_MAX_BYTES = 32;
/** Comfortably over GUARDRAIL_MAX_BYTES regardless of exact UTF-8 byte accounting. */
export const OVERSIZED_PROMPT: Prompt = { content: 'x'.repeat(200) };

function buildCatalog(): ModelCatalog {
  const catalog = new ModelCatalog();
  for (const candidate of [PRIMARY_CANDIDATE, SECONDARY_CANDIDATE]) {
    catalog.register({
      providerType: candidate.providerType,
      modelId: candidate.modelId,
      modalities: { text: { supported: true } },
      structuredOutput: false,
      toolCalling: false,
      streaming: false,
      contextWindowTokens: 32_000,
      lifecycle: { status: 'active' },
    });
  }
  return catalog;
}

/**
 * The real DefaultRoutingPolicy against the catalog above — registration
 * order (primary first) is what ranks PRIMARY_CANDIDATE ahead of
 * SECONDARY_CANDIDATE here, since neither entry declares pricing or a
 * latency hint for DefaultRoutingPolicy's cost/latency tie-breakers to
 * compare.
 */
export function selectCandidates(): readonly RoutingCandidate[] {
  return new DefaultRoutingPolicy().selectCandidates({ capabilities: { modalities: ['text'] } }, buildCatalog());
}

/**
 * A minimal Provider implementing the interface directly (no class, no
 * subclass) that always fails with a retryable, fallback-eligible error —
 * the same makeProvider(name, generate) shape
 * packages/gateway/src/execution/GatewayExecutor.test.ts already uses to
 * script deterministic failures, reused here rather than inventing a new
 * pattern. Never touches the network; the "failure" is just a thrown
 * error, synchronously deterministic on every call.
 */
function alwaysFailingProvider(name: string): Provider {
  return {
    name,
    generate(): Promise<ProviderResponse> {
      return Promise.reject(new ProviderUnavailableError(name));
    },
  };
}

export interface RoutingDemo {
  readonly bus: ObservabilityBus;
  readonly executor: GatewayExecutor;
  readonly candidates: readonly RoutingCandidate[];
}

/** Both candidates resolve to a real, always-succeeding StubProvider — nothing retries or falls back. */
export function buildNormalRoutingDemo(bus: ObservabilityBus): RoutingDemo {
  const candidates = selectCandidates();
  const executor = new GatewayExecutor({
    retryPolicy: new DefaultRetryPolicy({ baseDelayMs: 0 }),
    fallbackPolicy: new DefaultFallbackPolicy(),
    resolveProvider: (candidate) =>
      candidate.providerType === PRIMARY_CANDIDATE.providerType
        ? new StubProvider({ name: 'primary' })
        : new StubProvider({ name: 'secondary' }),
    observability: bus,
  });
  return { bus, executor, candidates };
}

/**
 * The primary candidate always fails (retryable) — maxAttempts: 2 means
 * exactly one retry against it before DefaultFallbackPolicy moves to the
 * secondary candidate, which is a real, always-succeeding StubProvider.
 */
export function buildRetryFallbackDemo(bus: ObservabilityBus): RoutingDemo {
  const candidates = selectCandidates();
  const executor = new GatewayExecutor({
    retryPolicy: new DefaultRetryPolicy({ maxAttempts: 2, baseDelayMs: 0 }),
    fallbackPolicy: new DefaultFallbackPolicy(),
    resolveProvider: (candidate) =>
      candidate.providerType === PRIMARY_CANDIDATE.providerType
        ? alwaysFailingProvider('primary')
        : new StubProvider({ name: 'secondary' }),
    observability: bus,
  });
  return { bus, executor, candidates };
}

/** Configured with a real SizeLimitGuardrail — only exercised by executeWithGuardrails(), never by execute(). */
export function buildGuardrailDemo(bus: ObservabilityBus): RoutingDemo {
  const candidates = selectCandidates();
  const executor = new GatewayExecutor({
    retryPolicy: new DefaultRetryPolicy({ baseDelayMs: 0 }),
    fallbackPolicy: new DefaultFallbackPolicy(),
    resolveProvider: () => new StubProvider({ name: 'primary' }),
    observability: bus,
    inputGuardrails: [new SizeLimitGuardrail({ maxTotalBytes: GUARDRAIL_MAX_BYTES })],
  });
  return { bus, executor, candidates };
}
