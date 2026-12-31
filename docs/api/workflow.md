# `@aidex/workflow` API reference

Version 2.0.0. These exports complement the [package README](https://github.com/getaidex/aidex/tree/main/packages/workflow#readme), which covers installation, the main API and limitations.

| Export | Purpose |
| --- | --- |
| `WorkflowAlreadyRegisteredError` | The id is already registered |
| `WorkflowContext` | The shared state type |
| `WorkflowEvent` | A lifecycle event |
| `WorkflowNotFoundError` | No workflow with that id |
| `WorkflowStep` | `name` and `execute(context)` |

## Declarations

```ts
class WorkflowAlreadyRegisteredError extends Error {
    readonly workflowId: string;
    constructor(workflowId: string);
}

type WorkflowContext<TState = Record<string, unknown>> = TState;

interface WorkflowEvent {
    readonly type: WorkflowEventType;
    readonly stepName?: string;
    readonly error?: unknown;
}

class WorkflowNotFoundError extends Error {
    readonly workflowId: string;
    constructor(workflowId: string);
}

interface WorkflowStep<TState = Record<string, unknown>> {
    readonly name: string;
    execute(context: WorkflowContext<TState>): Promise<void>;
}
```
