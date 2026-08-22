# @aidex/guardrails

## Installation

```sh
pnpm add @aidex/guardrails
```

```sh
npm install @aidex/guardrails
```

Aidex Gateway 1.1's composable, provider-agnostic input/output validators —
part of the approved architecture `Provider capabilities -> Model Catalog
-> Routing/selection -> Guardrails -> Gateway/execution`. This package owns
only the `Guardrail<T>` contract, its composition (`composeGuardrails`), and
a small set of built-in guardrails. It never selects/ranks candidates
(`@aidex/gateway`'s routing), never executes a request or retries/falls
back between providers (`@aidex/gateway`'s `GatewayExecutor`), and holds no
connections or credentials of any kind.

## Usage

```ts
import { composeGuardrails, SizeLimitGuardrail, MimeAllowlistGuardrail } from '@aidex/guardrails';

const guardrails = [
  new SizeLimitGuardrail({ maxTotalBytes: 5_000_000 }),
  new MimeAllowlistGuardrail({ allowedMimeTypes: ['image/png', 'image/jpeg'] }),
];

const outcome = await composeGuardrails(guardrails, prompt.content, {
  executionId: 'exec-1',
  stage: 'input',
});

if (outcome.result.decision === 'deny') {
  // outcome.result.reason / .code — see "Composition" below
}
```

In practice, guardrails are almost always configured on `@aidex/gateway`'s
`GatewayExecutor` (`inputGuardrails`/`outputGuardrails`) rather than called
directly — see that package's README, "Guardrails."

## Available guardrails

- **`SizeLimitGuardrail`** (`{ maxTotalBytes }`) — denies content whose
  estimated byte size exceeds the configured limit. Text is measured as
  UTF-8 bytes; inline image/file/audio/video parts by their decoded base64
  size; url-sourced parts count as 0 (unknowable without an I/O call this
  package deliberately never makes). Deny code: `content_too_large`.
- **`MimeAllowlistGuardrail`** (`{ allowedMimeTypes }`) — denies content
  containing any image/file/audio/video part whose `mimeType` isn't in the
  allowlist. The whole request is denied, never silently stripped of the
  disallowed part; text parts have no `mimeType` and are never checked.
  Deny code: `mime_type_not_allowed`.
- **`SchemaValidatorGuardrail`** (`{ schema: JsonSchema }`) — validates a
  provider's raw text output (JSON) against a JSON Schema. The
  provider-neutral fallback for structured output: wired as an output
  guardrail, it gives every provider the same guarantee — schema-conformant
  JSON or a denial with structural diagnostics, never silently coerced or
  repaired — regardless of whether the dispatched provider has native
  schema-constrained generation (currently only `GeminiProvider` does).
  Reuses `@aidex/providers`' `validateAgainstSchema` directly rather than
  reimplementing JSON Schema validation. Deny codes: `invalid_json`,
  `schema_validation_failed`.

## Composition

`composeGuardrails(guardrails, subject, context)` runs each guardrail in
order against `subject`, short-circuiting on the first `deny`:

- **`allow`** — no effect; the next guardrail runs against the same value.
- **`warn`** — observability-only, collected into `outcome.warnings`, never
  alters flow.
- **`transform`** — hands the next guardrail (and the final result) a new
  value, rather than mutating the original subject in place.
- **`deny`** — stops composition immediately. `composeGuardrails()` itself
  never throws — a `deny` is data (`{ decision: 'deny', reason, code? }`)
  returned in `outcome.result`; deciding what a deny means for the rest of
  a request (stop it? log it?) is the execution layer's job, not this
  package's. `@aidex/gateway`'s `GatewayExecutor.executeWithGuardrails()`
  is that consumer — it throws `GuardrailDeniedError` and emits a
  `'guardrail'` observability event (`stage`/`code` only, never a
  guardrail's own free-form `reason`) on deny.

`GuardrailContext` (`{ executionId, stage }`) is passed to every `check()`
call — `stage` is `'input'` or `'output'`, matching where in a Gateway
execution the guardrail ran.

## Writing your own guardrail

```ts
import type { Guardrail, GuardrailResult } from '@aidex/guardrails';

class MyGuardrail implements Guardrail<Prompt['content']> {
  readonly name = 'my-guardrail';
  check(subject: Prompt['content']): GuardrailResult<Prompt['content']> {
    return { decision: 'allow' };
  }
}
```

`check()` may return a `Promise` — synchronous built-ins don't need it, but
a guardrail doing real I/O (a PII-detection API call, say) isn't forced
synchronous.

## Dependency direction

`@aidex/guardrails` depends on `@aidex/core` (the `Guardrail<T>` contract
is generic, `Prompt`-agnostic) and, narrowly, `@aidex/providers` — only for
`validateAgainstSchema`/`JsonSchema` (`SchemaValidatorGuardrail`), never a
vendor SDK or concrete `Provider` class. This is acyclic: `@aidex/providers`
never depends on `@aidex/guardrails`.
