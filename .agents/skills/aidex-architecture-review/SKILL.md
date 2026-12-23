---
name: aidex-architecture-review
description: Review Aidex architecture, package boundaries, browser/server compatibility, release safety, and backward compatibility.
version: 1.3.0
---

Inspect existing public contracts before proposing abstractions. Keep Node-only implementations outside browser-safe entry points, preserve unrelated working-tree changes, and distinguish observed behavior from inference. Check exports, package contents, dependency versions, security boundaries, tests, and release workflows. Do not claim publication readiness until builds, regression tests, tarball contents, and compatibility checks pass.
