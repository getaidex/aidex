import type { JsonSchema } from '@aidex/providers';
import { describe, expect, it } from 'vitest';
import type { GuardrailContext } from '../types.js';
import { SchemaValidatorGuardrail } from './SchemaValidatorGuardrail.js';

const CONTEXT: GuardrailContext = { executionId: 'exec-1', stage: 'output' };

const PERSON_SCHEMA: JsonSchema = {
  type: 'object',
  properties: { name: { type: 'string' }, age: { type: 'integer' } },
  required: ['name', 'age'],
  additionalProperties: false,
};

describe('SchemaValidatorGuardrail', () => {
  it('allows a value that satisfies the schema', async () => {
    const guardrail = new SchemaValidatorGuardrail({ schema: PERSON_SCHEMA });

    const result = await guardrail.check(JSON.stringify({ name: 'Ada', age: 30 }), CONTEXT);

    expect(result).toEqual({ decision: 'allow' });
  });

  it('denies a value with a wrong property type', async () => {
    const guardrail = new SchemaValidatorGuardrail({ schema: PERSON_SCHEMA });

    const result = await guardrail.check(JSON.stringify({ name: 'Ada', age: 'thirty' }), CONTEXT);

    expect(result.decision).toBe('deny');
    expect(result).toMatchObject({ code: 'schema_validation_failed' });
  });

  it('denies a value missing a required property', async () => {
    const guardrail = new SchemaValidatorGuardrail({ schema: PERSON_SCHEMA });

    const result = await guardrail.check(JSON.stringify({ name: 'Ada' }), CONTEXT);

    expect(result.decision).toBe('deny');
  });

  it('includes structural validation detail in the deny reason', async () => {
    const guardrail = new SchemaValidatorGuardrail({ schema: PERSON_SCHEMA });

    const result = await guardrail.check(JSON.stringify({ name: 'Ada' }), CONTEXT);

    expect(result.decision).toBe('deny');
    if (result.decision === 'deny') {
      expect(result.reason).toContain('age');
      expect(result.reason).toContain('missing required property');
    }
  });

  it('denies content that is not valid JSON at all, rather than crashing or coercing', async () => {
    const guardrail = new SchemaValidatorGuardrail({ schema: PERSON_SCHEMA });

    const result = await guardrail.check('not json at all', CONTEXT);

    expect(result).toMatchObject({ decision: 'deny', code: 'invalid_json' });
  });

  it('never mutates or coerces — a valid value is preserved exactly, unchanged, via allow', async () => {
    const guardrail = new SchemaValidatorGuardrail({ schema: PERSON_SCHEMA });
    const raw = JSON.stringify({ name: 'Grace', age: 85 });

    const result = await guardrail.check(raw, CONTEXT);

    expect(result).toEqual({ decision: 'allow' });
  });

  it('validates nested objects', async () => {
    const schema: JsonSchema = {
      type: 'object',
      properties: { address: { type: 'object', properties: { city: { type: 'string' } }, required: ['city'] } },
      required: ['address'],
    };
    const guardrail = new SchemaValidatorGuardrail({ schema });

    const valid = await guardrail.check(JSON.stringify({ address: { city: 'Berlin' } }), CONTEXT);
    const invalid = await guardrail.check(JSON.stringify({ address: {} }), CONTEXT);

    expect(valid.decision).toBe('allow');
    expect(invalid.decision).toBe('deny');
  });

  it('validates array items', async () => {
    const schema: JsonSchema = { type: 'array', items: { type: 'string' }, minItems: 1 };
    const guardrail = new SchemaValidatorGuardrail({ schema });

    const valid = await guardrail.check(JSON.stringify(['a', 'b']), CONTEXT);
    const invalid = await guardrail.check(JSON.stringify([1, 2]), CONTEXT);
    const empty = await guardrail.check(JSON.stringify([]), CONTEXT);

    expect(valid.decision).toBe('allow');
    expect(invalid.decision).toBe('deny');
    expect(empty.decision).toBe('deny');
  });

  it('is never a ProviderError-shaped rejection — it always returns a GuardrailResult, never throws', () => {
    const guardrail = new SchemaValidatorGuardrail({ schema: PERSON_SCHEMA });

    expect(() => guardrail.check('garbage', CONTEXT)).not.toThrow();
    expect(guardrail.check('garbage', CONTEXT)).toMatchObject({ decision: 'deny' });
  });

  it('is named "schema-validator"', () => {
    expect(new SchemaValidatorGuardrail({ schema: PERSON_SCHEMA }).name).toBe('schema-validator');
  });
});
