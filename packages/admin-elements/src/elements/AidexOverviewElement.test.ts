// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { AdminController } from '@aidex/admin';
import { ConnectionManager } from '@aidex/connections';
import { InMemoryAIFeatureControl } from '@aidex/ai-control';
import { ObservabilityBus } from '@aidex/observability';
import { AidexOverviewElement } from './AidexOverviewElement.js';
import { AidexRecentExecutionsElement } from './AidexRecentExecutionsElement.js';

function mount(overrides: {
  connectionManager?: ConnectionManager;
  aiControl?: InMemoryAIFeatureControl;
  observability?: ObservabilityBus;
} = {}): { element: AidexOverviewElement; controller: AdminController; observability: ObservabilityBus } {
  const observability = overrides.observability ?? new ObservabilityBus();
  const controller = new AdminController({
    connectionManager: overrides.connectionManager ?? new ConnectionManager(),
    aiControl: overrides.aiControl ?? new InMemoryAIFeatureControl(),
    observability,
  });
  const element = new AidexOverviewElement();
  document.body.append(element);
  element.controller = controller;
  return { element, controller, observability };
}

describe('<aidex-overview>', () => {
  it('registers as a custom element', () => {
    expect(customElements.get('aidex-overview')).toBe(AidexOverviewElement);
  });

  it('renders the "AI Control Center" title as an h2 (Row 14N: <aidex-control-center> owns the shell\'s single persistent h1)', () => {
    const { element } = mount();
    expect(element.shadowRoot?.querySelector('h1')).toBeNull();
    expect(element.shadowRoot?.querySelector('h2')?.textContent).toBe('AI Control Center');
    element.remove();
  });

  describe('System Health card', () => {
    it('reflects a real "ok" health value with an operational label', () => {
      const { element } = mount();
      const value = element.shadowRoot?.querySelector('[data-testid="aidex-overview-health-value"]');
      expect(value?.textContent).toBe('Operational');
      expect(value?.getAttribute('data-status')).toBe('success');
      element.remove();
    });

    it('reflects "ai-disabled" using only the real AdminHealthStatus value, not an invented state', () => {
      const { element } = mount({ aiControl: new InMemoryAIFeatureControl({ enabled: false }) });
      const value = element.shadowRoot?.querySelector('[data-testid="aidex-overview-health-value"]');
      expect(value?.textContent).toBe('AI Disabled');
      expect(value?.getAttribute('data-status')).toBe('warning');
      element.remove();
    });

    it('reflects "no-enabled-connections"', () => {
      const connectionManager = new ConnectionManager();
      connectionManager.registerProviderFactory('stub', () => ({ name: 'stub', async generate(p) { return { content: p.content }; } }));
      connectionManager.register({ id: 'c1', providerType: 'stub', config: {}, enabled: false });
      const { element } = mount({ connectionManager });
      const value = element.shadowRoot?.querySelector('[data-testid="aidex-overview-health-value"]');
      expect(value?.textContent).toBe('No Connections');
      element.remove();
    });
  });

  describe('Executions card', () => {
    it('reflects snapshot.executions.length, labeled as a bounded observed window, not lifetime volume', () => {
      const observability = new ObservabilityBus();
      const { element } = mount({ observability });

      observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' });
      observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-2' });

      const value = element.shadowRoot?.querySelector('[data-testid="aidex-overview-executions-value"]');
      expect(value?.textContent).toBe('2');
      const card = value?.closest('.aidex-metric-card');
      expect(card?.textContent).toContain('Recently observed');
      // The copy explicitly disclaims lifetime volume ("not lifetime
      // volume") rather than silently implying it — the word itself is
      // expected to appear as part of that disclaimer.
      expect(card?.textContent).toMatch(/not lifetime volume/i);

      element.remove();
    });

    it('shows 0 for a fresh controller with no executions', () => {
      const { element } = mount();
      expect(element.shadowRoot?.querySelector('[data-testid="aidex-overview-executions-value"]')?.textContent).toBe('0');
      element.remove();
    });
  });

  describe('Errors card', () => {
    it('reflects snapshot.observability.errorCount and tints danger when > 0', () => {
      const observability = new ObservabilityBus();
      const { element } = mount({ observability });

      observability.trackError({ error: new Error('boom') });

      const value = element.shadowRoot?.querySelector('[data-testid="aidex-overview-errors-value"]');
      expect(value?.textContent).toBe('1');
      expect(value?.getAttribute('data-tone')).toBe('danger');

      element.remove();
    });

    it('is 0 with no tone attribute when there are no errors', () => {
      const { element } = mount();
      const value = element.shadowRoot?.querySelector('[data-testid="aidex-overview-errors-value"]');
      expect(value?.textContent).toBe('0');
      expect(value?.hasAttribute('data-tone')).toBe(false);
      element.remove();
    });
  });

  describe('Usage card', () => {
    it('shows both tokens and cost when available', () => {
      const observability = new ObservabilityBus();
      const { element } = mount({ observability });

      observability.trackTokens({ totalTokens: 1234 });
      observability.trackCost({ totalCost: 0.0512 });

      const value = element.shadowRoot?.querySelector('[data-testid="aidex-overview-usage-value"]');
      const card = value?.closest('.aidex-metric-card');
      expect(value?.textContent).toBe('1,234 tok');
      expect(card?.textContent).toContain('$0.0512');

      element.remove();
    });

    it('shows a "no usage" state, never fake data, when nothing has been recorded', () => {
      const { element } = mount();
      const value = element.shadowRoot?.querySelector('[data-testid="aidex-overview-usage-value"]');
      const card = value?.closest('.aidex-metric-card');
      expect(value?.textContent).toBe('—');
      expect(card?.textContent).toContain('No usage recorded yet');
      element.remove();
    });

    it('never invents a per-provider/per-model breakdown', () => {
      const observability = new ObservabilityBus();
      const { element } = mount({ observability });
      observability.trackTokens({ totalTokens: 10 });

      const card = element.shadowRoot?.querySelector('[data-testid="aidex-overview-usage-value"]')?.closest('.aidex-metric-card');
      expect(card?.querySelectorAll('li, tr').length ?? 0).toBe(0);

      element.remove();
    });
  });

  it('does not render a "Success Rate" card — the four-card system is Health/Executions/Errors/Usage only', () => {
    const { element } = mount();
    const eyebrows = [...(element.shadowRoot?.querySelectorAll('.aidex-eyebrow') ?? [])].map((e) => e.textContent);
    expect(eyebrows).toEqual(['System Health', 'Executions', 'Errors', 'Usage']);
    expect(element.shadowRoot?.textContent ?? '').not.toMatch(/success rate/i);
    element.remove();
  });

  it('composes <aidex-recent-executions> as a child, reusing the real executions data', () => {
    const observability = new ObservabilityBus();
    const { element } = mount({ observability });

    observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-shared' });

    const child = element.shadowRoot?.querySelector('aidex-recent-executions');
    expect(child).toBeInstanceOf(AidexRecentExecutionsElement);
    expect(child?.shadowRoot?.querySelector('[data-testid="aidex-recent-executions-row-exec-shared"]')).not.toBeNull();

    element.remove();
  });

  it('the metric grid uses CSS Grid (responsive via media queries, not JavaScript breakpoints)', () => {
    const { element } = mount();
    const styleText = element.shadowRoot?.querySelector('style')?.textContent ?? '';
    expect(styleText).toContain('.aidex-metric-grid');
    expect(styleText).toContain('display: grid');
    expect(styleText).toContain('@media (max-width: 900px)');
    expect(styleText).toContain('@media (max-width: 480px)');
    element.remove();
  });

  it('every card is built on the shared .aidex-surface-elevated primitive (Row 14E.1), not a new surface system', () => {
    const { element } = mount();
    const cards = element.shadowRoot?.querySelectorAll('.aidex-metric-card') ?? [];
    expect(cards).toHaveLength(4);
    for (const card of cards) {
      expect(card.classList.contains('aidex-surface-elevated')).toBe(true);
    }
    element.remove();
  });

  it('updates reactively on a fresh subscribe() event, without polling or timers', () => {
    const observability = new ObservabilityBus();
    const { element } = mount({ observability });

    expect(element.shadowRoot?.querySelector('[data-testid="aidex-overview-executions-value"]')?.textContent).toBe('0');

    observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-live' });

    expect(element.shadowRoot?.querySelector('[data-testid="aidex-overview-executions-value"]')?.textContent).toBe('1');

    element.remove();
  });

  it('does not rebuild the <aidex-recent-executions> child node identity on snapshot updates', () => {
    const observability = new ObservabilityBus();
    const { element } = mount({ observability });

    const before = element.shadowRoot?.querySelector('aidex-recent-executions');
    observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' });
    const after = element.shadowRoot?.querySelector('aidex-recent-executions');

    expect(before).toBe(after);

    element.remove();
  });

  describe('selectedExecutionId (Row 14N)', () => {
    it('forwards to the embedded <aidex-recent-executions>, marking the matching row as selected', () => {
      const observability = new ObservabilityBus();
      const { element } = mount({ observability });
      observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' });

      element.selectedExecutionId = 'exec-1';

      const recentExecutions = element.shadowRoot?.querySelector('aidex-recent-executions') as AidexRecentExecutionsElement;
      expect(recentExecutions.selectedExecutionId).toBe('exec-1');
      expect(
        recentExecutions.shadowRoot?.querySelector('[data-testid="aidex-recent-executions-row-exec-1"]')?.getAttribute('aria-selected')
      ).toBe('true');

      element.remove();
    });

    it("the embedded row's Inspect button dispatches a bubbling, composed aidex-inspect-execution CustomEvent, unaided", () => {
      const observability = new ObservabilityBus();
      const { element } = mount({ observability });
      observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' });

      let detail: unknown;
      document.addEventListener('aidex-inspect-execution', (event) => {
        detail = (event as CustomEvent).detail;
      });

      const recentExecutions = element.shadowRoot?.querySelector('aidex-recent-executions') as AidexRecentExecutionsElement;
      recentExecutions.shadowRoot?.querySelector<HTMLButtonElement>('button[aria-label="Inspect execution exec-1"]')?.click();

      expect(detail).toEqual({ executionId: 'exec-1' });

      element.remove();
    });
  });

  it('renders no sparkline when fewer than 2 executions have a token count', () => {
    const observability = new ObservabilityBus();
    const { element } = mount({ observability });

    observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' });
    observability.trackTokens({ totalTokens: 10, executionId: 'exec-1' });

    const grid = element.shadowRoot?.querySelector('[data-testid="aidex-overview-metric-grid"]');
    expect(grid?.querySelector('.aidex-sparkline')).toBeNull();

    element.remove();
  });

  it('renders a sparkline with one point per usable execution, oldest to newest, capped at 10', () => {
    const observability = new ObservabilityBus();
    const { element } = mount({ observability });

    // AdminController's snapshot is newest-first; seed 12 executions.
    // exec-1 and exec-2 are decoys: high values that must be DROPPED by a
    // correct slice(-10) (they're the two oldest), but WOULD be kept by the
    // regression this test guards against (slice(0, 10) instead of
    // slice(-10)). exec-3..exec-12 are a real, strictly-increasing recent
    // trend. Because 500 sits far outside exec-3..exec-12's own range, a
    // buggy slice that keeps exec-1/exec-2 changes the min/max used for
    // normalization — unlike a monotonic-subset bug, this is visible in the
    // rendered points, not silently absorbed by re-normalization.
    observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' });
    observability.trackTokens({ totalTokens: 500, executionId: 'exec-1' });
    observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-2' });
    observability.trackTokens({ totalTokens: 500, executionId: 'exec-2' });
    for (let i = 3; i <= 12; i++) {
      observability.trackProvider({ provider: 'gemini', success: true, executionId: `exec-${i}` });
      observability.trackTokens({ totalTokens: (i - 2) * 10, executionId: `exec-${i}` });
    }

    const grid = element.shadowRoot?.querySelector('[data-testid="aidex-overview-metric-grid"]');
    const polyline = grid?.querySelector('.aidex-sparkline polyline');
    expect(polyline).not.toBeNull();

    const points = polyline?.getAttribute('points')?.trim().split(' ') ?? [];
    expect(points.length).toBe(10); // capped at 10, not all 12

    const yCoordinates = points.map((p) => Number(p.split(',')[1]));
    // Every point strictly decreasing (chronologically increasing token
    // counts → decreasing y) is now a REAL discriminator: if the decoys
    // (500, 500) were wrongly included, the first two y-values would be
    // tied (both at the top, y≈2) instead of properly decreasing, and the
    // decoys' presence would also compress the real trend's points toward
    // the bottom of the range — either way this assertion fails on the bug.
    for (let i = 1; i < yCoordinates.length; i++) {
      expect(yCoordinates[i]).toBeLessThan(yCoordinates[i - 1]);
    }
    // The decoys (500) must not appear at all — if they did, the min/max
    // used for normalization would span 500, and the real trend's own max
    // (100) would land well above y=2 (pad) instead of at it.
    expect(yCoordinates[yCoordinates.length - 1]).toBeCloseTo(2, 0);

    element.remove();
  });

  it('ignores executions with no recorded token count', () => {
    const observability = new ObservabilityBus();
    const { element } = mount({ observability });

    observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-no-tokens' });
    observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-a' });
    observability.trackTokens({ totalTokens: 5, executionId: 'exec-a' });
    observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-b' });
    observability.trackTokens({ totalTokens: 15, executionId: 'exec-b' });

    const grid = element.shadowRoot?.querySelector('[data-testid="aidex-overview-metric-grid"]');
    const polyline = grid?.querySelector('.aidex-sparkline polyline');
    expect(polyline).not.toBeNull();
    const points = polyline?.getAttribute('points')?.trim().split(' ') ?? [];
    expect(points.length).toBe(2); // exec-no-tokens excluded

    element.remove();
  });

  it('renders a flat mid-height line when every usable value is identical, not a crash', () => {
    const observability = new ObservabilityBus();
    const { element } = mount({ observability });

    observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' });
    observability.trackTokens({ totalTokens: 20, executionId: 'exec-1' });
    observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-2' });
    observability.trackTokens({ totalTokens: 20, executionId: 'exec-2' });

    const grid = element.shadowRoot?.querySelector('[data-testid="aidex-overview-metric-grid"]');
    const polyline = grid?.querySelector('.aidex-sparkline polyline');
    const points = polyline?.getAttribute('points')?.trim().split(' ') ?? [];
    expect(points.length).toBe(2);
    for (const point of points) {
      const [, y] = point.split(',').map(Number);
      expect(y).toBeCloseTo(10, 1); // height/2 for a 20px-tall sparkline
    }

    element.remove();
  });
});
