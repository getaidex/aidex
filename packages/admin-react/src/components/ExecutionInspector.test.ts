// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, act, cleanup, fireEvent } from '@testing-library/react';
import React from 'react';
import { AdminController } from '@aidex/admin';
import { ConnectionManager } from '@aidex/connections';
import { InMemoryAIFeatureControl } from '@aidex/ai-control';
import { ObservabilityBus } from '@aidex/observability';
import { ExecutionInspector } from './ExecutionInspector.js';

afterEach(cleanup);

function makeController(observability = new ObservabilityBus()) {
  const controller = new AdminController({
    connectionManager: new ConnectionManager(),
    aiControl: new InMemoryAIFeatureControl(),
    observability,
  });
  return { controller, observability };
}

describe('ExecutionInspector', () => {
  it('shows an honest empty state when no executionId is supplied', () => {
    const { controller } = makeController();
    render(React.createElement(ExecutionInspector, { controller }));

    expect(screen.getByTestId('execution-inspector-empty')).toHaveTextContent('No execution selected');
  });

  it('shows an honest empty state when the executionId is not found in the current snapshot', () => {
    const { controller } = makeController();
    render(React.createElement(ExecutionInspector, { controller, executionId: 'does-not-exist' }));

    expect(screen.getByTestId('execution-inspector-empty')).toBeInTheDocument();
  });

  it('renders Overview fields for a normal execution', () => {
    const { controller, observability } = makeController();
    act(() =>
      observability.trackProvider({ provider: 'gemini', requestedModel: 'gemini-2.0-flash', success: true, executionId: 'exec-1' })
    );
    render(React.createElement(ExecutionInspector, { controller, executionId: 'exec-1' }));

    expect(screen.getByTestId('execution-inspector')).toHaveTextContent('exec-1');
    expect(screen.getByTestId('execution-inspector')).toHaveTextContent('gemini');
    expect(screen.getByTestId('execution-inspector')).toHaveTextContent('gemini-2.0-flash');
    expect(screen.getByTestId('execution-inspector')).toHaveTextContent('success');
  });

  it('shows the actual model only when it genuinely differs from the requested model', () => {
    const { controller, observability } = makeController();
    act(() =>
      observability.trackProvider({
        provider: 'openrouter',
        requestedModel: 'openrouter/auto',
        actualProvider: 'anthropic',
        actualModel: 'anthropic/claude-3-haiku',
        success: true,
        executionId: 'exec-diff',
      })
    );
    render(React.createElement(ExecutionInspector, { controller, executionId: 'exec-diff' }));

    expect(screen.getByTestId('execution-inspector')).toHaveTextContent('openrouter/auto');
    expect(screen.getByTestId('execution-inspector')).toHaveTextContent('anthropic / anthropic/claude-3-haiku');
  });

  it('omits the Actual Model row when it matches the requested model', () => {
    const { controller, observability } = makeController();
    act(() =>
      observability.trackProvider({ provider: 'gemini', requestedModel: 'gemini-2.0-flash', success: true, executionId: 'exec-same' })
    );
    render(React.createElement(ExecutionInspector, { controller, executionId: 'exec-same' }));

    expect(screen.getAllByText('gemini-2.0-flash')).toHaveLength(1);
  });

  it('renders duration, tokens, and cost', () => {
    const { controller, observability } = makeController();
    act(() => {
      observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' });
      observability.trackDuration({ durationMs: 250, executionId: 'exec-1' });
      observability.trackTokens({ totalTokens: 500, inputTokens: 200, outputTokens: 300, executionId: 'exec-1' });
      observability.trackCost({ totalCost: 0.0125, executionId: 'exec-1' });
    });
    render(React.createElement(ExecutionInspector, { controller, executionId: 'exec-1' }));

    const el = screen.getByTestId('execution-inspector');
    expect(el).toHaveTextContent('250ms');
    expect(el).toHaveTextContent('500 tok');
    expect(el).toHaveTextContent('200 in');
    expect(el).toHaveTextContent('300 out');
    expect(el).toHaveTextContent('$0.0125');
  });

  it('renders "—" for undefined optional fields (duration/tokens/cost/provider)', () => {
    const { controller, observability } = makeController();
    act(() => observability.trackError({ error: new Error('boom'), executionId: 'exec-bare' }));
    render(React.createElement(ExecutionInspector, { controller, executionId: 'exec-bare' }));

    const el = screen.getByTestId('execution-inspector');
    // Duration/Tokens/Cost/Provider/Requested Model all fall back to em dash.
    expect(el.textContent?.match(/—/g)?.length).toBeGreaterThanOrEqual(3);
  });

  it('renders the error code, only when present, never the raw error message', () => {
    const { controller, observability } = makeController();
    class StubAuthError extends Error {
      code = 'PROVIDER_AUTH_FAILED';
      constructor() {
        super('leaked-secret-detail sk-should-not-appear');
        this.name = 'ProviderAuthenticationError';
      }
    }
    act(() => {
      observability.trackProvider({ provider: 'gemini', success: false, executionId: 'exec-err' });
      observability.trackError({ error: new StubAuthError(), executionId: 'exec-err' });
    });
    render(React.createElement(ExecutionInspector, { controller, executionId: 'exec-err' }));

    expect(screen.getByTestId('execution-inspector-error-code')).toHaveTextContent('PROVIDER_AUTH_FAILED');
    expect(document.body.innerHTML).not.toContain('sk-should-not-appear');
  });

  it('omits the Error section entirely when there is no errorCode', () => {
    const { controller, observability } = makeController();
    act(() => observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' }));
    render(React.createElement(ExecutionInspector, { controller, executionId: 'exec-1' }));

    expect(screen.queryByTestId('execution-inspector-error-code')).not.toBeInTheDocument();
  });

  it('composes RoutingDetail for the inspected execution when routing is present, with real data', () => {
    const { controller, observability } = makeController();
    act(() =>
      observability.trackRoutingDecision({
        executionId: 'exec-routed',
        candidatesConsidered: [{ providerType: 'gemini', modelId: 'a' }],
        selected: { providerType: 'gemini', modelId: 'a' },
      })
    );
    render(React.createElement(ExecutionInspector, { controller, executionId: 'exec-routed' }));

    expect(screen.getByTestId('routing-detail-selected')).toHaveTextContent('gemini / a');
  });

  it('omits the routing section entirely when execution.routing is absent', () => {
    const { controller, observability } = makeController();
    act(() => observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-plain' }));
    render(React.createElement(ExecutionInspector, { controller, executionId: 'exec-plain' }));

    expect(screen.queryByTestId('routing-detail')).not.toBeInTheDocument();
  });

  it('renders guardrail stage/code when execution.guardrailDenial is present, using only stage/code', () => {
    const { controller, observability } = makeController();
    act(() => observability.trackGuardrailDenial({ executionId: 'exec-denied', stage: 'input', code: 'content_too_large' }));
    render(React.createElement(ExecutionInspector, { controller, executionId: 'exec-denied' }));

    const el = screen.getByTestId('execution-inspector');
    expect(el).toHaveTextContent('INPUT');
    expect(el).toHaveTextContent('content_too_large');
  });

  it('never renders a guardrail reason, even when smuggled through raw event metadata', () => {
    const { controller, observability } = makeController();
    const SECRET = 'SECRET_PROMPT_SHOULD_NEVER_APPEAR';
    act(() =>
      observability.emit({
        event: 'guardrail',
        metadata: { executionId: 'exec-1', stage: 'input', code: 'content_too_large', reason: SECRET },
      })
    );
    render(React.createElement(ExecutionInspector, { controller, executionId: 'exec-1' }));

    expect(document.body.innerHTML).not.toContain(SECRET);
  });

  it('never renders arbitrary extraneous fields injected onto the raw execution event', () => {
    const { controller, observability } = makeController();
    const SECRET = 'sk-inspector-secret-should-never-appear';
    act(() =>
      observability.emit({
        event: 'provider',
        metadata: { provider: 'gemini', success: true, executionId: 'exec-1', apiKey: SECRET, rawPrompt: SECRET },
      })
    );
    render(React.createElement(ExecutionInspector, { controller, executionId: 'exec-1' }));

    expect(document.body.innerHTML).not.toContain(SECRET);
  });

  it('omits the guardrail section entirely when there is no denial', () => {
    const { controller, observability } = makeController();
    act(() => observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' }));
    render(React.createElement(ExecutionInspector, { controller, executionId: 'exec-1' }));

    expect(screen.getByTestId('execution-inspector').textContent).not.toContain('Guardrail');
  });

  it('shows a "Close inspection" button only when onClose is supplied, and invokes it', () => {
    const { controller } = makeController();
    const onClose = vi.fn();
    render(React.createElement(ExecutionInspector, { controller, onClose }));

    const button = screen.getByRole('button', { name: 'Close inspection' });
    fireEvent.click(button);

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('omits the close button when onClose is not supplied', () => {
    const { controller } = makeController();
    render(React.createElement(ExecutionInspector, { controller }));

    expect(screen.queryByRole('button', { name: 'Close inspection' })).not.toBeInTheDocument();
  });

  it('updates reactively when the underlying controller changes', () => {
    const { controller, observability } = makeController();
    act(() => observability.trackProvider({ provider: 'gemini', success: true, executionId: 'exec-1' }));
    render(React.createElement(ExecutionInspector, { controller, executionId: 'exec-1' }));

    expect(screen.getByTestId('execution-inspector')).not.toHaveTextContent('250ms');

    act(() => observability.trackDuration({ durationMs: 250, executionId: 'exec-1' }));

    expect(screen.getByTestId('execution-inspector')).toHaveTextContent('250ms');
  });

  it('preserves consumer-provided className', () => {
    const { controller } = makeController();
    render(React.createElement(ExecutionInspector, { controller, className: 'consumer-class' }));

    expect(screen.getByTestId('execution-inspector')).toHaveClass('consumer-class');
  });
});
