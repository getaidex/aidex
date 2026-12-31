# `@aidex/admin-elements` API reference

Version 2.0.0. These exports complement the [package README](https://github.com/getaidex/aidex/tree/main/packages/admin-elements#readme), which covers installation, the main API and limitations.

| Export | Purpose |
| --- | --- |
| `AidexAIControlElement` | `aidex-*` element: AI switches |
| `AidexAIControlPanelElement` | Element: AI control panel section |
| `AidexAdminDashboardElement` | Element: compact dashboard |
| `AidexConnectionsElement` | Element: connection list |
| `AidexConnectionsGridElement` | Element: connections section |
| `AidexControlCenterElement` | Element: the `<aidex-control-center>` shell |
| `AidexExecutionInspectorElement` | Element: one execution in detail |
| `AidexExecutionsElement` | Element: executions section |
| `AidexGuardrailActivityElement` | Element: guardrail denials |
| `AidexHealthElement` | Element: health badge |
| `AidexObservabilityElement` | Element: observability totals |
| `AidexObservabilityPanelElement` | Element: observability section |
| `AidexOverviewElement` | Element: overview section |
| `AidexProvidersElement` | Element: provider list |
| `AidexProvidersGridElement` | Element: providers section |
| `AidexRecentExecutionsElement` | Element: recent executions table |
| `AidexRoutingActivityElement` | Element: routing attempts |
| `ControlCenterSection` | Id of a Control Center section |

Each element class extends `AidexElement` and is registered when the package is imported. Set its `controller` property.
