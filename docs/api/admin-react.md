# `@aidex/admin-react` API reference

Version 2.0.0. These exports complement the [package README](https://github.com/getaidex/aidex/tree/main/packages/admin-react#readme), which covers installation, the main API and limitations.

| Export | Purpose |
| --- | --- |
| `AIControlPanelProps` | Props of `AIControlPanel` |
| `AIControlProps` | Props of `AIControl` |
| `AdminOverviewProps` | Props of `AdminOverview` |
| `ConnectionListProps` | Props of `ConnectionList` |
| `ConnectionsGridProps` | Props of `ConnectionsGrid` |
| `ControlCenterSection` | Id of a Control Center section |
| `ExecutionInspectorProps` | Props of `ExecutionInspector` |
| `GuardrailActivityProps` | Props of `GuardrailActivity` |
| `ObservabilityPanelProps` | Props of `ObservabilityPanel` |
| `ObservabilitySummaryProps` | Props of `ObservabilitySummary` |
| `OverviewProps` | Props of `Overview` |
| `ProvidersGridProps` | Props of `ProvidersGrid` |
| `RecentExecutionsProps` | Props of `RecentExecutions` |

## Declarations

```ts
interface AIControlPanelProps {
    controller: AdminController;
    className?: string;
}

interface AIControlProps {
    controller: AdminController;
    features?: readonly string[];
    className?: string;
}

interface AdminOverviewProps {
    controller: AdminController;
    className?: string;
}

interface ConnectionListProps {
    controller: AdminController;
    className?: string;
}

interface ConnectionsGridProps {
    controller: AdminController;
    className?: string;
}

type ControlCenterSection = 'overview' | 'executions' | 'routing' | 'guardrails' | 'connections' | 'providers' | 'ai-control' | 'observability';

interface ExecutionInspectorProps {
    controller: AdminController;
    executionId?: string;
    className?: string;
    onClose?: () => void;
}

interface GuardrailActivityProps {
    controller: AdminController;
    className?: string;
    onInspectExecution?: (executionId: string) => void;
}

interface ObservabilityPanelProps {
    controller: AdminController;
    className?: string;
}

interface ObservabilitySummaryProps {
    controller: AdminController;
    className?: string;
}

interface OverviewProps {
    controller: AdminController;
    className?: string;
    onViewRouting?: (executionId: string) => void;
    onViewGuardrail?: (executionId: string) => void;
    onInspectExecution?: (executionId: string) => void;
    selectedExecutionId?: string;
}

interface ProvidersGridProps {
    controller: AdminController;
    className?: string;
}

interface RecentExecutionsProps {
    controller: AdminController;
    className?: string;
    onViewRouting?: (executionId: string) => void;
    onViewGuardrail?: (executionId: string) => void;
    onInspectExecution?: (executionId: string) => void;
    selectedExecutionId?: string;
}
```
