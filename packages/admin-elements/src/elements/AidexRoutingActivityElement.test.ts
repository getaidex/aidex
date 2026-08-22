// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { AdminController } from '@aidex/admin';
import type { AttemptMetadata, RoutingDecisionMetadata } from '@aidex/observability';
import { ConnectionManager } from '@aidex/connections';
import { InMemoryAIFeatureControl } from '@aidex/ai-control';
import { ObservabilityBus } from '@aidex/observability';
import { AidexRoutingActivityElement } from './AidexRoutingActivityElement.js';

const CANDIDATE_A = { providerType: 'gemini', modelId: 'a' };
const CANDIDATE_B = { providerType: 'openai', modelId: 'b' };

function routingDecision(overrides: Partial<RoutingDecisionMetadata> = {}): RoutingDecisionMetadata {
  return { executionId: 'exec-1', candidatesConsidered: [CANDIDATE_A, CANDIDATE_B], selected: CANDIDATE_A, ...overrides };
}

function attempt(overrides: Partial<AttemptMetadata> = {}): AttemptMetadata {
  return {
    executionId: 'exec-1',
    candidate: CANDIDATE_A,
    outcome: 'success',
    durationMs: 42,
    startedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function mount(): { element: AidexRoutingActivityElement; observability: ObservabilityBus } {
  const observability = new ObservabilityBus();
  const controller = new AdminController({
    connectionManager: new ConnectionManager(),
    aiControl: new InMemoryAIFeatureControl(),
    observability,
  });
  const element = new AidexRoutingActivityElement();
  document.body.append(element);
  element.controller = controller;
  return { element, observability };
}

describe('<aidex-routing-activity>', () => {
  it('registers as a custom element', () => {
    expect(customElements.get('aidex-routing-activity')).toBe(AidexRoutingActivityElement);
  });

  it('shows a neutral empty state when no observed execution has routing data', () => {
    const { element } = mount();
    expect(element.shadowRoot?.querySelector('.aidex-routing-empty')?.textContent).toContain('No routing activity');
    expect(element.shadowRoot?.querySelector('[data-testid="aidex-routing-candidates"]')).toBeNull();
    element.remove();
  });

  it('renders candidatesConsidered as explicit chips, never JSON.stringify', () => {
    const { element, observability } = mount();
    observability.trackRoutingDecision(routingDecision());

    const candidates = element.shadowRoot?.querySelector('[data-testid="aidex-routing-candidates"]');
    expect(candidates?.textContent).toContain('gemini / a');
    expect(candidates?.textContent).toContain('openai / b');
    expect(element.shadowRoot?.innerHTML).not.toContain('{"providerType"');

    element.remove();
  });

  it('renders the selected candidate clearly when present', () => {
    const { element, observability } = mount();
    observability.trackRoutingDecision(routingDecision({ selected: CANDIDATE_B }));

    const selected = element.shadowRoot?.querySelector('[data-testid="aidex-routing-selected"]');
    expect(selected?.textContent).toBe('openai / b');

    element.remove();
  });

  it('honestly represents no selection, never inventing one, when every candidate was exhausted', () => {
    const { element, observability } = mount();
    observability.trackRoutingDecision(routingDecision({ selected: undefined }));

    const none = element.shadowRoot?.querySelector('[data-testid="aidex-routing-selected-none"]');
    expect(none?.textContent).toContain('No candidate selected');
    expect(element.shadowRoot?.querySelector('[data-testid="aidex-routing-selected"]')).toBeNull();

    element.remove();
  });

  it('renders attempts in correct, non-fabricated order (retry -> fallback -> success)', () => {
    const { element, observability } = mount();
    observability.trackAttempt(attempt({ candidate: CANDIDATE_A, outcome: 'retry', attempt: 1 }));
    observability.trackAttempt(attempt({ candidate: CANDIDATE_A, outcome: 'fallback', attempt: 2 }));
    observability.trackAttempt(attempt({ candidate: CANDIDATE_B, outcome: 'success', attempt: 1 }));
    observability.trackRoutingDecision(routingDecision({ selected: CANDIDATE_B }));

    const items = [...(element.shadowRoot?.querySelectorAll('[data-testid="aidex-routing-attempts"] li') ?? [])];
    expect(items).toHaveLength(3);
    expect(items.map((li) => li.textContent?.includes('retry'))).toEqual([true, false, false]);
    expect(items.map((li) => li.textContent?.includes('fallback'))).toEqual([false, true, false]);
    expect(items.map((li) => li.textContent?.includes('success'))).toEqual([false, false, true]);
    expect(items[0]?.textContent).toContain('1.');
    expect(items[1]?.textContent).toContain('2.');
    expect(items[2]?.textContent).toContain('3.');

    element.remove();
  });

  it('uses only the four real AttemptOutcome values with semantic status treatment', () => {
    const { element, observability } = mount();
    observability.trackAttempt(attempt({ outcome: 'exhausted' }));

    const badge = element.shadowRoot?.querySelector('[data-testid="aidex-routing-attempts"] [data-status]');
    expect(badge?.textContent).toBe('exhausted');
    expect(badge?.getAttribute('data-status')).toBe('danger');

    element.remove();
  });

  it('renders retryable state only when the attempt actually provided one', () => {
    const { element, observability } = mount();
    observability.trackAttempt(attempt({ outcome: 'retry', retryable: true }));

    const item = element.shadowRoot?.querySelector('[data-testid="aidex-routing-attempts"] li');
    expect(item?.textContent).toContain('retryable');

    element.remove();
  });

  it('omits retryable text for a successful attempt that never set it', () => {
    const { element, observability } = mount();
    observability.trackAttempt(attempt({ outcome: 'success' }));

    const item = element.shadowRoot?.querySelector('[data-testid="aidex-routing-attempts"] li');
    expect(item?.textContent).not.toContain('retryable');
    expect(item?.textContent).not.toContain('not retryable');

    element.remove();
  });

  it('renders duration for every attempt', () => {
    const { element, observability } = mount();
    observability.trackAttempt(attempt({ durationMs: 777 }));

    expect(element.shadowRoot?.querySelector('[data-testid="aidex-routing-attempts"] li')?.textContent).toContain('777ms');

    element.remove();
  });

  it('renders errorType only when present, never for a success attempt', () => {
    const { element, observability } = mount();
    observability.trackAttempt(attempt({ outcome: 'exhausted', errorType: 'ProviderRateLimitError' }));
    observability.trackAttempt(attempt({ executionId: 'exec-2', outcome: 'success' }));
    // This test asserts on exec-1's attempt specifically — target it
    // explicitly rather than relying on "most recently observed", which
    // is a different, unrelated concern (see the "executionId targeting"
    // describe block below) and races on a same-millisecond timestamp tie
    // between the two trackAttempt() calls above with no real time gap.
    element.executionId = 'exec-1';

    const items = [...(element.shadowRoot?.querySelectorAll('[data-testid="aidex-routing-attempts"] li') ?? [])];
    expect(items[0]?.textContent).toContain('ProviderRateLimitError');

    element.remove();
  });

  it('never renders an arbitrary/extraneous field injected onto the raw event metadata', () => {
    const { element, observability } = mount();
    const SECRET = 'sk-routing-secret-should-never-appear';

    observability.emit({
      event: 'attempt',
      metadata: { executionId: 'exec-1', candidate: CANDIDATE_A, outcome: 'success', durationMs: 1, startedAt: 'x', rawPrompt: SECRET },
    });

    expect(element.shadowRoot?.innerHTML).not.toContain(SECRET);

    element.remove();
  });

  describe('executionId targeting', () => {
    it('defaults to the most recently observed execution with routing data when unset', () => {
      vi.useFakeTimers();
      try {
        const { element, observability } = mount();
        observability.trackRoutingDecision(routingDecision({ executionId: 'exec-old', selected: CANDIDATE_A }));
        // AdminController orders executions by first-observed timestamp;
        // without a real time gap, two emissions in the same millisecond
        // tie and sort order isn't guaranteed (see AdminController's own
        // test suite for the identical precedent).
        vi.advanceTimersByTime(1000);
        observability.trackRoutingDecision(routingDecision({ executionId: 'exec-new', selected: CANDIDATE_B }));

        expect(element.shadowRoot?.querySelector('[data-testid="aidex-routing-selected"]')?.textContent).toBe(
          'openai / b'
        );

        element.remove();
      } finally {
        vi.useRealTimers();
      }
    });

    it('shows the explicitly requested execution when executionId is set', () => {
      const { element, observability } = mount();
      observability.trackRoutingDecision(routingDecision({ executionId: 'exec-a', selected: CANDIDATE_A }));
      observability.trackRoutingDecision(routingDecision({ executionId: 'exec-b', selected: CANDIDATE_B }));

      element.executionId = 'exec-a';

      expect(element.shadowRoot?.querySelector('[data-testid="aidex-routing-selected"]')?.textContent).toBe('gemini / a');

      element.remove();
    });

    it('shows the targeted-empty state for an executionId with no routing data, without reconstructing from provider fields', () => {
      const { element, observability } = mount();
      observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-no-routing' });

      element.executionId = 'exec-no-routing';

      expect(element.shadowRoot?.querySelector('.aidex-routing-empty')?.textContent).toContain(
        'no Gateway routing data'
      );

      element.remove();
    });
  });

  it('updates reactively when new routing/attempt events arrive on the same subscription', () => {
    const { element, observability } = mount();
    expect(element.shadowRoot?.querySelector('[data-testid="aidex-routing-candidates"]')).toBeNull();

    observability.trackRoutingDecision(routingDecision());

    expect(element.shadowRoot?.querySelector('[data-testid="aidex-routing-candidates"]')).not.toBeNull();

    element.remove();
  });

  describe('Inspect action (Row 14Q)', () => {
    it('renders an "Inspect" button for the shown execution', () => {
      const { element, observability } = mount();
      observability.trackRoutingDecision(routingDecision({ executionId: 'exec-1' }));

      const button = element.shadowRoot?.querySelector('button[aria-label="Inspect execution exec-1"]');
      expect(button?.textContent).toBe('Inspect');

      element.remove();
    });

    it('omits the Inspect button entirely in the empty state — never invents an executionId to target', () => {
      const { element } = mount();

      expect(element.shadowRoot?.querySelector('.aidex-routing-empty')).not.toBeNull();
      expect(element.shadowRoot?.querySelector('button')).toBeNull();

      element.remove();
    });

    it('clicking Inspect dispatches a bubbling, composed aidex-navigate-to-execution CustomEvent carrying the exact executionId being shown', () => {
      const { element, observability } = mount();
      observability.trackRoutingDecision(routingDecision({ executionId: 'exec-specific' }));
      element.executionId = 'exec-specific';

      let detail: unknown;
      document.addEventListener('aidex-navigate-to-execution', (event) => {
        detail = (event as CustomEvent).detail;
      });

      element.shadowRoot?.querySelector<HTMLButtonElement>('button[aria-label="Inspect execution exec-specific"]')?.click();

      expect(detail).toEqual({ executionId: 'exec-specific' });

      element.remove();
    });

    it('is a real, keyboard-focusable <button>, distinct from aidex-inspect-execution', () => {
      const { element, observability } = mount();
      observability.trackRoutingDecision(routingDecision({ executionId: 'exec-1' }));

      const button = element.shadowRoot?.querySelector('button[aria-label="Inspect execution exec-1"]');
      expect(button?.tagName).toBe('BUTTON');

      let navigateFired = false;
      let inspectFired = false;
      document.addEventListener('aidex-navigate-to-execution', () => {
        navigateFired = true;
      });
      document.addEventListener('aidex-inspect-execution', () => {
        inspectFired = true;
      });
      (button as HTMLButtonElement)?.click();

      expect(navigateFired).toBe(true);
      expect(inspectFired).toBe(false);

      element.remove();
    });
  });

  describe('showInspectAction (production fix)', () => {
    it('renders the Inspect button by default (standalone usage is unaffected)', () => {
      const { element, observability } = mount();
      observability.trackRoutingDecision(routingDecision({ executionId: 'exec-1' }));

      expect(element.showInspectAction).toBe(true);
      expect(element.shadowRoot?.querySelector('button[aria-label="Inspect execution exec-1"]')).not.toBeNull();

      element.remove();
    });

    it('omits the Inspect button entirely when showInspectAction is set to false', () => {
      const { element, observability } = mount();
      observability.trackRoutingDecision(routingDecision({ executionId: 'exec-1' }));
      element.showInspectAction = false;

      expect(element.shadowRoot?.querySelector('button')).toBeNull();
      expect(element.shadowRoot?.querySelector('h2')?.textContent).toBe('Routing Activity');

      element.remove();
    });

    it('restores the Inspect button when showInspectAction is set back to true', () => {
      const { element, observability } = mount();
      observability.trackRoutingDecision(routingDecision({ executionId: 'exec-1' }));
      element.showInspectAction = false;
      element.showInspectAction = true;

      expect(element.shadowRoot?.querySelector('button[aria-label="Inspect execution exec-1"]')).not.toBeNull();

      element.remove();
    });
  });

  describe('headingLevel (production patch #2)', () => {
    it('defaults to 2 — h2 heading + h3 subsections, matching standalone/section usage', () => {
      const { element, observability } = mount();
      observability.trackRoutingDecision(routingDecision({ executionId: 'exec-1' }));

      expect(element.headingLevel).toBe(2);
      expect(element.shadowRoot?.querySelector('h2')?.textContent).toBe('Routing Activity');
      expect(element.shadowRoot?.querySelectorAll('h3')).toHaveLength(3);
      expect(element.shadowRoot?.querySelector('h4')).toBeNull();

      element.remove();
    });

    it('headingLevel=3 renders h3 heading + h4 subsections, no h2 at all', () => {
      const { element, observability } = mount();
      observability.trackRoutingDecision(routingDecision({ executionId: 'exec-1' }));
      element.headingLevel = 3;

      expect(element.shadowRoot?.querySelector('h2')).toBeNull();
      expect(element.shadowRoot?.querySelector('h3')?.textContent).toBe('Routing Activity');
      expect(element.shadowRoot?.querySelectorAll('h4')).toHaveLength(3);

      element.remove();
    });

    it('headingLevel=3 applies to the empty state\'s heading too', () => {
      const { element } = mount();
      element.headingLevel = 3;

      expect(element.shadowRoot?.querySelector('h3')?.textContent).toBe('Routing Activity');
      expect(element.shadowRoot?.querySelector('h2')).toBeNull();

      element.remove();
    });

    it('subsection headings keep the same visual class (aidex-routing-subheading) regardless of level, so headingLevel never changes rendered size', () => {
      const { element, observability } = mount();
      observability.trackRoutingDecision(routingDecision({ executionId: 'exec-1' }));
      element.headingLevel = 3;

      const subheading = element.shadowRoot?.querySelector('h4');
      expect(subheading).not.toBeNull();
      expect(subheading?.className).toBe('aidex-routing-subheading');

      element.remove();
    });
  });
});
