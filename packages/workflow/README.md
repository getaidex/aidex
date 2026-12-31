# @aidex/workflow

Sequential step orchestration over shared state, with cancellation and lifecycle events.

[Documentation](https://getaidex.github.io/aidex/packages/workflow) · [All packages](https://github.com/getaidex/aidex#package-ecosystem) · [Changelog](https://github.com/getaidex/aidex/blob/main/CHANGELOG.md) · [Issues](https://github.com/getaidex/aidex/issues)

## When to use it

Use it to run a fixed sequence of steps, such as several engines in order.

## Installation

```sh
npm install @aidex/workflow
```

## Quick start

```ts
import { Workflow, WorkflowExecutor } from '@aidex/workflow';

const workflow = new Workflow<{ total: number }>('sum');
workflow.addStep({ name: 'one', execute: async (s) => { s.total += 1; } });
workflow.addStep({ name: 'two', execute: async (s) => { s.total += 2; } });

const state = await new WorkflowExecutor().execute(workflow, { total: 0 });
console.log(state.total); // 3
```

## Capabilities

- Ordered steps sharing one state object
- Cancellation with `AbortSignal`
- Lifecycle events
- A registry for workflows with ids

## API overview

`Workflow`, `WorkflowExecutor`, `WorkflowRegistry`, `WorkflowCancelledError` and related errors.

## Compatibility

- **Runtime:** Isomorphic. Runs in Node.js and bundles for the browser.
- **Node.js:** >=20.19.0
- **Modules:** ESM and CommonJS, with TypeScript declarations

## Security

Steps are trusted code.

## Limitations

- Sequential only. No branching, parallel steps or persistence.
- Cancellation cannot interrupt synchronous work already running.

## Related packages

- [`@aidex/sdk`](https://github.com/getaidex/aidex/tree/main/packages/sdk): `ai.workflow(id)`
- [`@aidex/content`](https://github.com/getaidex/aidex/tree/main/packages/content): ready-made content workflows

## License

MIT. See [LICENSE](https://github.com/getaidex/aidex/blob/main/LICENSE).
