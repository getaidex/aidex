/**
 * Narrates the same three scenarios GatewayRouting.test.ts asserts on —
 * normal routing, retry-then-fallback, and a guardrail denial — all
 * against a real GatewayExecutor, a real ModelCatalog, and StubProvider.
 * No network, no API key, no real delay: every retry is forced to 0ms.
 */
import { GuardrailDeniedError } from '@aidex/gateway';
import { ObservabilityBus } from '@aidex/observability';
import {
  buildGuardrailDemo,
  buildNormalRoutingDemo,
  buildRetryFallbackDemo,
  OVERSIZED_PROMPT,
  SHORT_PROMPT,
} from './setup.js';

function printEventsFor(bus: ObservabilityBus, executionId: string): void {
  for (const entry of bus.getTimeline()) {
    if (entry.metadata?.executionId === executionId) {
      console.log(`   [${entry.event}]`, entry.metadata);
    }
  }
}

async function main() {
  const bus = new ObservabilityBus();

  console.log('1. Normal routing — both candidates healthy, the primary is selected');
  const routing = buildNormalRoutingDemo(bus);
  const routingResult = await routing.executor.execute({
    candidates: routing.candidates,
    prompt: SHORT_PROMPT,
    options: { executionId: 'routing-demo' },
  });
  console.log('   Result:', routingResult.content);
  printEventsFor(bus, 'routing-demo');

  console.log('\n2. Retry then fallback — the primary candidate always fails');
  const retryFallback = buildRetryFallbackDemo(bus);
  const retryResult = await retryFallback.executor.execute({
    candidates: retryFallback.candidates,
    prompt: SHORT_PROMPT,
    options: { executionId: 'retry-fallback-demo' },
  });
  console.log('   Result:', retryResult.content);
  printEventsFor(bus, 'retry-fallback-demo');

  console.log('\n3. Guardrail denial — the prompt exceeds the configured size limit');
  const guardrail = buildGuardrailDemo(bus);
  try {
    await guardrail.executor.executeWithGuardrails({
      candidates: guardrail.candidates,
      prompt: OVERSIZED_PROMPT,
      options: { executionId: 'guardrail-demo' },
    });
    console.log('   Unexpected: the guardrail did not deny the request.');
  } catch (error) {
    if (error instanceof GuardrailDeniedError) {
      console.log('   Denied as expected. Thrown error reason (caller-visible only):', error.reason);
    } else {
      throw error;
    }
  }
  printEventsFor(bus, 'guardrail-demo');

  console.log('\n4. Full observability timeline (all three demos, in emission order):');
  for (const entry of bus.getTimeline()) {
    console.log(`   [${entry.event}]`, entry.metadata);
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
