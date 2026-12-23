---
name: aidex-integration
description: Integrate applications with Aidex's public SDK, providers, engines, workflows, tools, guardrails, and observability APIs.
version: 1.3.0
---

Use public `@aidex/*` exports and preserve the library-first boundary. Prefer `AIBuilder` for application wiring, `Engine` for provider-independent work, `Tool` for deterministic callable capabilities, and `WorkflowExecutor` for sequential composition. Keep credentials in `connections` and provider-specific code outside core. Add cancellation, structured errors, permission declarations, and observability events for new execution paths.
