import type { ContentPart, Prompt, Provider, ProviderResponse } from '@aidex/core';
import { ProviderRateLimitError, ProviderUnavailableError } from '@aidex/providers';
import { MimeAllowlistGuardrail, SizeLimitGuardrail } from '@aidex/guardrails';
import type { Guardrail, GuardrailContext, GuardrailResult } from '@aidex/guardrails';
import { describe, expect, it, vi } from 'vitest';
import type { RoutingCandidate } from '../routing/types.js';
import { GuardrailDeniedError } from './errors.js';
import { GatewayExecutor } from './GatewayExecutor.js';
import type { FallbackPolicy, GatewayExecutorConfig, RetryPolicy } from './types.js';

const CANDIDATE_A: RoutingCandidate = { providerType: 'gemini', modelId: 'a' };
const CANDIDATE_B: RoutingCandidate = { providerType: 'openai', modelId: 'b' };
const PROMPT: Prompt = { content: 'hello' };

function retryPolicy(maxAttempts: number): RetryPolicy {
  return {
    maxAttempts,
    shouldRetry: (error, attempt) => error.retryable && attempt < maxAttempts,
    nextDelayMs: () => 0,
  };
}

const noFallback: FallbackPolicy = { nextCandidate: () => undefined };
const nextInList: FallbackPolicy = { nextCandidate: (_f, remaining) => remaining[0] };

function makeProvider(name: string, generate: Provider['generate']): Provider {
  return { name, generate };
}

function makeExecutor(overrides: Partial<GatewayExecutorConfig> = {}, resolve?: () => Provider): GatewayExecutor {
  return new GatewayExecutor({
    retryPolicy: retryPolicy(3),
    fallbackPolicy: noFallback,
    resolveProvider: resolve ?? (() => makeProvider('gemini', async (prompt) => ({ content: `echo:${JSON.stringify(prompt.content)}` }))),
    ...overrides,
  });
}

function allowGuardrail<T>(name: string): Guardrail<T> {
  return { name, check: vi.fn().mockReturnValue({ decision: 'allow' } satisfies GuardrailResult<T>) };
}

function denyGuardrail<T>(name: string, reason: string, code?: string): Guardrail<T> {
  return { name, check: vi.fn().mockReturnValue({ decision: 'deny', reason, code } satisfies GuardrailResult<T>) };
}

describe('GatewayExecutor.executeWithGuardrails()', () => {
  describe('no guardrails configured', () => {
    it('behaves like execute(), wrapped, with no warnings', async () => {
      const executor = makeExecutor();

      const result = await executor.executeWithGuardrails({ candidates: [CANDIDATE_A], prompt: PROMPT });

      expect(result.warnings).toEqual([]);
      expect(result.response.content).toBe('echo:"hello"');
    });

    it('leaves execute() itself completely unaffected by guardrail config being present', async () => {
      const input = allowGuardrail<Prompt['content']>('noop');
      const executor = makeExecutor({ inputGuardrails: [input] });

      const response = await executor.execute({ candidates: [CANDIDATE_A], prompt: PROMPT });

      expect(response.content).toBe('echo:"hello"');
      expect(input.check).not.toHaveBeenCalled();
    });
  });

  describe('input guardrails — allow/deny/transform/warn', () => {
    it('allow: the provider executes normally', async () => {
      const g = allowGuardrail<Prompt['content']>('a');
      const executor = makeExecutor({ inputGuardrails: [g] });

      const result = await executor.executeWithGuardrails({ candidates: [CANDIDATE_A], prompt: PROMPT });

      expect(g.check).toHaveBeenCalledWith('hello', expect.objectContaining({ stage: 'input' }));
      expect(result.response.content).toBe('echo:"hello"');
    });

    it('deny: the provider never executes, and GuardrailDeniedError is thrown', async () => {
      const generate = vi.fn().mockResolvedValue({ content: 'should never happen' } satisfies ProviderResponse);
      const executor = makeExecutor(
        { inputGuardrails: [denyGuardrail('size', 'too big', 'content_too_large')] },
        () => makeProvider('gemini', generate)
      );

      await expect(
        executor.executeWithGuardrails({ candidates: [CANDIDATE_A], prompt: PROMPT })
      ).rejects.toThrow(GuardrailDeniedError);
      expect(generate).not.toHaveBeenCalled();
    });

    it('deny carries the guardrail\'s reason and code onto GuardrailDeniedError', async () => {
      const executor = makeExecutor({ inputGuardrails: [denyGuardrail('size', 'too big', 'content_too_large')] });

      const error = await executor
        .executeWithGuardrails({ candidates: [CANDIDATE_A], prompt: PROMPT })
        .catch((e) => e as GuardrailDeniedError);

      expect(error).toBeInstanceOf(GuardrailDeniedError);
      expect(error.reason).toBe('too big');
      expect(error.code).toBe('content_too_large');
    });

    it('transform: the provider receives the transformed content, not the original', async () => {
      let seenContent: Prompt['content'] | undefined;
      const transform: Guardrail<Prompt['content']> = {
        name: 'upper',
        check: (subject) => ({ decision: 'transform', value: typeof subject === 'string' ? subject.toUpperCase() : subject }),
      };
      const executor = makeExecutor(
        { inputGuardrails: [transform] },
        () =>
          makeProvider('gemini', async (prompt) => {
            seenContent = prompt.content;
            return { content: 'ok' };
          })
      );

      await executor.executeWithGuardrails({ candidates: [CANDIDATE_A], prompt: PROMPT });

      expect(seenContent).toBe('HELLO');
    });

    it('warn: the provider executes and the warning is retained on the result', async () => {
      const warn: Guardrail<Prompt['content']> = {
        name: 'suspicious',
        check: () => ({ decision: 'warn', reason: 'looks odd' }),
      };
      const executor = makeExecutor({ inputGuardrails: [warn] });

      const result = await executor.executeWithGuardrails({ candidates: [CANDIDATE_A], prompt: PROMPT });

      expect(result.response.content).toBe('echo:"hello"');
      expect(result.warnings).toEqual([{ guardrail: 'suspicious', reason: 'looks odd' }]);
    });

    it('multiple guardrails run in configured order, short-circuiting on the first deny', async () => {
      const first = allowGuardrail<Prompt['content']>('first');
      const second = denyGuardrail<Prompt['content']>('second', 'denied here');
      const third = allowGuardrail<Prompt['content']>('third');
      const executor = makeExecutor({ inputGuardrails: [first, second, third] });

      await expect(
        executor.executeWithGuardrails({ candidates: [CANDIDATE_A], prompt: PROMPT })
      ).rejects.toThrow(GuardrailDeniedError);

      expect(first.check).toHaveBeenCalled();
      expect(third.check).not.toHaveBeenCalled();
    });

    it('transform chaining: each guardrail sees the previous one\'s transformed value', async () => {
      let seenContent: Prompt['content'] | undefined;
      const appendA: Guardrail<Prompt['content']> = {
        name: 'a',
        check: (subject) => ({ decision: 'transform', value: `${subject as string}-a` }),
      };
      const appendB: Guardrail<Prompt['content']> = {
        name: 'b',
        check: (subject) => ({ decision: 'transform', value: `${subject as string}-b` }),
      };
      const executor = makeExecutor(
        { inputGuardrails: [appendA, appendB] },
        () =>
          makeProvider('gemini', async (prompt) => {
            seenContent = prompt.content;
            return { content: 'ok' };
          })
      );

      await executor.executeWithGuardrails({ candidates: [CANDIDATE_A], prompt: { content: 'x' } });

      expect(seenContent).toBe('x-a-b');
    });
  });

  describe('output guardrails — allow/deny/transform/warn', () => {
    it('allow: the response passes through unchanged', async () => {
      const g = allowGuardrail<string>('a');
      const executor = makeExecutor({ outputGuardrails: [g] });

      const result = await executor.executeWithGuardrails({ candidates: [CANDIDATE_A], prompt: PROMPT });

      expect(g.check).toHaveBeenCalledWith('echo:"hello"', expect.objectContaining({ stage: 'output' }));
      expect(result.response.content).toBe('echo:"hello"');
    });

    it('deny: the request rejects with GuardrailDeniedError even though the provider already succeeded', async () => {
      const executor = makeExecutor({ outputGuardrails: [denyGuardrail('output-size', 'response too large')] });

      await expect(
        executor.executeWithGuardrails({ candidates: [CANDIDATE_A], prompt: PROMPT })
      ).rejects.toThrow(GuardrailDeniedError);
    });

    it('transform: the returned response.content reflects the transform, other fields are preserved', async () => {
      const redact: Guardrail<string> = {
        name: 'redact',
        check: (subject) => ({ decision: 'transform', value: subject.replace('hello', '[redacted]') }),
      };
      const executor = makeExecutor(
        { outputGuardrails: [redact] },
        () => makeProvider('gemini', async () => ({ content: 'hello world', metadata: { provider: 'gemini' } }))
      );

      const result = await executor.executeWithGuardrails({ candidates: [CANDIDATE_A], prompt: PROMPT });

      expect(result.response.content).toBe('[redacted] world');
      expect(result.response.metadata).toEqual({ provider: 'gemini' });
    });

    it('warn: the response executes and the warning is retained', async () => {
      const warn: Guardrail<string> = { name: 'output-warn', check: () => ({ decision: 'warn', reason: 'long response' }) };
      const executor = makeExecutor({ outputGuardrails: [warn] });

      const result = await executor.executeWithGuardrails({ candidates: [CANDIDATE_A], prompt: PROMPT });

      expect(result.warnings).toEqual([{ guardrail: 'output-warn', reason: 'long response' }]);
    });

    it('combines input and output warnings, in order', async () => {
      const inputWarn: Guardrail<Prompt['content']> = { name: 'in', check: () => ({ decision: 'warn', reason: 'input warn' }) };
      const outputWarn: Guardrail<string> = { name: 'out', check: () => ({ decision: 'warn', reason: 'output warn' }) };
      const executor = makeExecutor({ inputGuardrails: [inputWarn], outputGuardrails: [outputWarn] });

      const result = await executor.executeWithGuardrails({ candidates: [CANDIDATE_A], prompt: PROMPT });

      expect(result.warnings).toEqual([
        { guardrail: 'in', reason: 'input warn' },
        { guardrail: 'out', reason: 'output warn' },
      ]);
    });
  });

  describe('retry/fallback interaction', () => {
    it('a provider retryable failure still retries when guardrails allow', async () => {
      let calls = 0;
      const executor = makeExecutor(
        { inputGuardrails: [allowGuardrail('a')], retryPolicy: retryPolicy(3) },
        () =>
          makeProvider('gemini', async () => {
            calls++;
            if (calls < 2) {
              throw new ProviderRateLimitError('gemini');
            }
            return { content: 'succeeded on retry' };
          })
      );

      const result = await executor.executeWithGuardrails({ candidates: [CANDIDATE_A], prompt: PROMPT });

      expect(result.response.content).toBe('succeeded on retry');
      expect(calls).toBe(2);
    });

    it('a provider failure after retries are exhausted still falls back', async () => {
      const failingA = async () => {
        throw new ProviderUnavailableError('gemini');
      };
      const succeedingB = async () => ({ content: 'B handled it' });
      const executor = new GatewayExecutor({
        retryPolicy: retryPolicy(1),
        fallbackPolicy: nextInList,
        resolveProvider: (candidate) =>
          candidate.providerType === 'gemini' ? makeProvider('gemini', failingA) : makeProvider('openai', succeedingB),
      });

      const result = await executor.executeWithGuardrails({
        candidates: [CANDIDATE_A, CANDIDATE_B],
        prompt: PROMPT,
      });

      expect(result.response.content).toBe('B handled it');
    });

    it('a guardrail denial never reaches the fallback policy', async () => {
      const nextCandidate = vi.fn();
      const executor = makeExecutor({
        inputGuardrails: [denyGuardrail('x', 'denied')],
        fallbackPolicy: { nextCandidate },
      });

      await expect(
        executor.executeWithGuardrails({ candidates: [CANDIDATE_A, CANDIDATE_B], prompt: PROMPT })
      ).rejects.toThrow(GuardrailDeniedError);
      expect(nextCandidate).not.toHaveBeenCalled();
    });

    it('a guardrail denial never triggers a retry', async () => {
      const shouldRetry = vi.fn();
      const executor = makeExecutor({
        inputGuardrails: [denyGuardrail('x', 'denied')],
        retryPolicy: { maxAttempts: 3, shouldRetry, nextDelayMs: () => 0 },
      });

      await expect(
        executor.executeWithGuardrails({ candidates: [CANDIDATE_A], prompt: PROMPT })
      ).rejects.toThrow(GuardrailDeniedError);
      expect(shouldRetry).not.toHaveBeenCalled();
    });

    it('an output guardrail denial does not retry or fall back — the provider call already completed', async () => {
      const generate = vi.fn().mockResolvedValue({ content: 'x' } satisfies ProviderResponse);
      const nextCandidate = vi.fn();
      const executor = makeExecutor(
        { outputGuardrails: [denyGuardrail('x', 'denied')], fallbackPolicy: { nextCandidate } },
        () => makeProvider('gemini', generate)
      );

      await expect(
        executor.executeWithGuardrails({ candidates: [CANDIDATE_A, CANDIDATE_B], prompt: PROMPT })
      ).rejects.toThrow(GuardrailDeniedError);
      expect(generate).toHaveBeenCalledTimes(1);
      expect(nextCandidate).not.toHaveBeenCalled();
    });

    it('provider errors retain their normal retryable classification through executeWithGuardrails', async () => {
      const nextCandidate = vi.fn().mockReturnValue(undefined);
      const executor = makeExecutor(
        {
          inputGuardrails: [allowGuardrail('a')],
          retryPolicy: retryPolicy(1),
          fallbackPolicy: { nextCandidate },
        },
        () =>
          makeProvider('gemini', async () => {
            throw new ProviderUnavailableError('gemini');
          })
      );

      const error = await executor
        .executeWithGuardrails({ candidates: [CANDIDATE_A], prompt: PROMPT })
        .catch((e) => e);

      expect(nextCandidate).toHaveBeenCalled();
      expect(error.name).toBe('GatewayExhaustedError');
    });
  });

  describe('multimodal — real Guardrails package built-ins', () => {
    it('SizeLimitGuardrail denies oversized content before the provider is called', async () => {
      const generate = vi.fn();
      const executor = makeExecutor(
        { inputGuardrails: [new SizeLimitGuardrail({ maxTotalBytes: 3 })] },
        () => makeProvider('gemini', generate)
      );

      await expect(
        executor.executeWithGuardrails({ candidates: [CANDIDATE_A], prompt: { content: 'hello' } })
      ).rejects.toThrow(GuardrailDeniedError);
      expect(generate).not.toHaveBeenCalled();
    });

    it('SizeLimitGuardrail allows content within the limit, and the provider executes', async () => {
      const executor = makeExecutor({ inputGuardrails: [new SizeLimitGuardrail({ maxTotalBytes: 100 })] });

      const result = await executor.executeWithGuardrails({ candidates: [CANDIDATE_A], prompt: PROMPT });

      expect(result.response.content).toBe('echo:"hello"');
    });

    it('MimeAllowlistGuardrail denies a disallowed image mimeType before the provider is called', async () => {
      const generate = vi.fn();
      const parts: ContentPart[] = [
        { type: 'image', source: { kind: 'inline', data: 'AAAA' }, mimeType: 'image/tiff' },
      ];
      const executor = makeExecutor(
        { inputGuardrails: [new MimeAllowlistGuardrail({ allowedMimeTypes: ['image/png'] })] },
        () => makeProvider('gemini', generate)
      );

      await expect(
        executor.executeWithGuardrails({ candidates: [CANDIDATE_A], prompt: { content: parts } })
      ).rejects.toThrow(GuardrailDeniedError);
      expect(generate).not.toHaveBeenCalled();
    });

    it('a ContentPart[] prompt survives unchanged through the Gateway pipeline when no transform occurs', async () => {
      const parts: ContentPart[] = [
        { type: 'text', text: 'describe this' },
        { type: 'image', source: { kind: 'inline', data: 'AAAA' }, mimeType: 'image/png' },
      ];
      let seenContent: Prompt['content'] | undefined;
      const executor = makeExecutor(
        { inputGuardrails: [new MimeAllowlistGuardrail({ allowedMimeTypes: ['image/png'] })] },
        () =>
          makeProvider('gemini', async (prompt) => {
            seenContent = prompt.content;
            return { content: 'ok' };
          })
      );

      await executor.executeWithGuardrails({ candidates: [CANDIDATE_A], prompt: { content: parts } });

      expect(seenContent).toEqual(parts);
      expect(Array.isArray(seenContent)).toBe(true);
    });
  });

  describe('security — no credentials/config leak through guardrail results', () => {
    it('a resolveProvider closure\'s secret never appears in the result or a thrown error', async () => {
      const SECRET = 'sk-gateway-guardrails-secret-1234567890';
      const executor = makeExecutor(
        { inputGuardrails: [denyGuardrail('x', 'denied')] },
        () => makeProvider('gemini', async () => ({ content: 'x', raw: { apiKey: SECRET } }))
      );

      const error = await executor
        .executeWithGuardrails({ candidates: [CANDIDATE_A], prompt: PROMPT })
        .catch((e) => e);

      expect(JSON.stringify(error)).not.toContain(SECRET);
      expect(JSON.stringify(CANDIDATE_A)).not.toContain(SECRET);
    });

    it('a successful result never carries anything beyond the provider\'s own response + warnings', async () => {
      const executor = makeExecutor({ inputGuardrails: [allowGuardrail('a')] });

      const result = await executor.executeWithGuardrails({ candidates: [CANDIDATE_A], prompt: PROMPT });

      expect(Object.keys(result).sort()).toEqual(['response', 'warnings']);
    });
  });
});
