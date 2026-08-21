import { describe, expect, it, vi } from 'vitest';
import { composeGuardrails } from './compose.js';
import type { Guardrail, GuardrailContext } from './types.js';

const CONTEXT: GuardrailContext = { executionId: 'exec-1', stage: 'input' };

function allowGuardrail(name: string): Guardrail<string> {
  return { name, check: vi.fn().mockReturnValue({ decision: 'allow' }) };
}

describe('composeGuardrails', () => {
  it('allows a subject that passes every guardrail, returning it unchanged', async () => {
    const outcome = await composeGuardrails([allowGuardrail('a'), allowGuardrail('b')], 'hello', CONTEXT);

    expect(outcome.result).toEqual({ decision: 'allow' });
    expect(outcome.value).toBe('hello');
    expect(outcome.warnings).toEqual([]);
  });

  it('allows when the guardrail list is empty', async () => {
    const outcome = await composeGuardrails([], 'hello', CONTEXT);

    expect(outcome.result).toEqual({ decision: 'allow' });
    expect(outcome.value).toBe('hello');
  });

  it('short-circuits on the first deny, never calling later guardrails', async () => {
    const later = allowGuardrail('later');
    const denyGuardrail: Guardrail<string> = {
      name: 'deny-me',
      check: vi.fn().mockReturnValue({ decision: 'deny', reason: 'nope', code: 'test_denial' }),
    };

    const outcome = await composeGuardrails([denyGuardrail, later], 'hello', CONTEXT);

    expect(outcome.result).toEqual({ decision: 'deny', reason: 'nope', code: 'test_denial' });
    expect(later.check).not.toHaveBeenCalled();
  });

  it('preserves the value as of denial — a transform applied before the deny is kept, not rolled back', async () => {
    const transform: Guardrail<string> = {
      name: 'upper',
      check: vi.fn().mockReturnValue({ decision: 'transform', value: 'HELLO' }),
    };
    const deny: Guardrail<string> = {
      name: 'deny-me',
      check: vi.fn().mockReturnValue({ decision: 'deny', reason: 'nope' }),
    };

    const outcome = await composeGuardrails([transform, deny], 'hello', CONTEXT);

    expect(outcome.value).toBe('HELLO');
    expect(deny.check).toHaveBeenCalledWith('HELLO', CONTEXT);
  });

  it('chains transforms — each guardrail after the first sees the previous transform result', async () => {
    const appendA: Guardrail<string> = {
      name: 'append-a',
      check: vi.fn((subject: string) => ({ decision: 'transform' as const, value: `${subject}-a` })),
    };
    const appendB: Guardrail<string> = {
      name: 'append-b',
      check: vi.fn((subject: string) => ({ decision: 'transform' as const, value: `${subject}-b` })),
    };

    const outcome = await composeGuardrails([appendA, appendB], 'x', CONTEXT);

    expect(outcome.value).toBe('x-a-b');
    expect(appendB.check).toHaveBeenCalledWith('x-a', CONTEXT);
  });

  it('collects warnings without altering the value or short-circuiting', async () => {
    const warn: Guardrail<string> = {
      name: 'warn-me',
      check: vi.fn().mockReturnValue({ decision: 'warn', reason: 'looks odd' }),
    };
    const after = allowGuardrail('after');

    const outcome = await composeGuardrails([warn, after], 'hello', CONTEXT);

    expect(outcome.result).toEqual({ decision: 'allow' });
    expect(outcome.value).toBe('hello');
    expect(outcome.warnings).toEqual([{ guardrail: 'warn-me', reason: 'looks odd' }]);
    expect(after.check).toHaveBeenCalled();
  });

  it('collects multiple warnings in order', async () => {
    const warnA: Guardrail<string> = {
      name: 'a',
      check: vi.fn().mockReturnValue({ decision: 'warn', reason: 'first' }),
    };
    const warnB: Guardrail<string> = {
      name: 'b',
      check: vi.fn().mockReturnValue({ decision: 'warn', reason: 'second' }),
    };

    const outcome = await composeGuardrails([warnA, warnB], 'hello', CONTEXT);

    expect(outcome.warnings).toEqual([
      { guardrail: 'a', reason: 'first' },
      { guardrail: 'b', reason: 'second' },
    ]);
  });

  it('awaits an async guardrail before moving to the next one', async () => {
    const order: string[] = [];
    const asyncGuardrail: Guardrail<string> = {
      name: 'async',
      check: async () => {
        await new Promise((resolve) => setTimeout(resolve, 1));
        order.push('async-done');
        return { decision: 'allow' };
      },
    };
    const next: Guardrail<string> = {
      name: 'next',
      check: () => {
        order.push('next-called');
        return { decision: 'allow' };
      },
    };

    await composeGuardrails([asyncGuardrail, next], 'hello', CONTEXT);

    expect(order).toEqual(['async-done', 'next-called']);
  });

  it('passes the given context through to every guardrail unchanged', async () => {
    const guardrail = allowGuardrail('a');
    const context: GuardrailContext = { executionId: 'exec-42', stage: 'output' };

    await composeGuardrails([guardrail], 'hello', context);

    expect(guardrail.check).toHaveBeenCalledWith('hello', context);
  });
});
