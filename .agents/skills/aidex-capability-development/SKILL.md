---
name: aidex-capability-development
description: Build deterministic Aidex tools and capabilities with explicit security, schemas, permissions, and runtime evidence.
version: 1.3.0
---

Use `Tool` and `ToolRegistry` as the primary deterministic contract. Validate inputs before execution, declare least-privilege permissions, return structured results, and emit execution lifecycle events. For external processes, use argument arrays with `shell: false`, trusted executable configuration, canonical authorized roots, timeout and AbortSignal cancellation, bounded output, and explicit error handling. Never add arbitrary shell execution or automatic binary installation. Report PASS, FAIL, or UNVERIFIED for stated acceptance criteria.
