# @aidex/capabilities-runtime

Server-only primitives for authorized paths, bounded trusted processes and fail-closed protected execution.

[Documentation](https://getaidex.github.io/aidex/packages/capabilities-runtime) · [All packages](https://github.com/getaidex/aidex#package-ecosystem) · [Changelog](https://github.com/getaidex/aidex/blob/main/CHANGELOG.md) · [Issues](https://github.com/getaidex/aidex/issues)

This README documents version 2.0.0. `npm view @aidex/capabilities-runtime version` shows the version npm serves. Protected execution and resource approval exports need 2.0.0 or later.

## When to use it

Use it in host code that must run a specific installed executable, such as FFprobe or a glTF validator, with path, time and output limits.

## Installation

```sh
npm install @aidex/capabilities-runtime
```

## Quick start

```ts
import { authorizePath, runTrustedProcess } from '@aidex/capabilities-runtime';

// Resolves the real path and rejects anything outside the roots.
const input = await authorizePath('/srv/assets/clip.mp4', ['/srv/assets']);

const result = await runTrustedProcess(['-version'], { executable: '/usr/local/bin/ffprobe', timeoutMs: 5000 });
console.log(input, result.code);
```

## Capabilities

- Canonical path authorization against allowed roots
- Argument-array process execution with timeout, cancellation and output limits, never through a shell
- Trusted-host media inspection and glTF validation
- Resource approval records
- `bindProtectedExecution`, which refuses to run without a host-verified isolation backend

## API overview

`authorizePath`, `runTrustedProcess`, `inspectMedia`, `validateGltf`, `isResourceApproved`, `bindProtectedExecution` and typed errors.

## API reference

All other exports are described in the [`@aidex/capabilities-runtime` API reference](https://github.com/getaidex/aidex/blob/main/docs/api/capabilities-runtime.md).

## Compatibility

- **Runtime:** Node.js server only.
- **Node.js:** >=20.19.0
- **Modules:** ESM and CommonJS, with TypeScript declarations

## Security

**Untrusted code execution is disabled.** No isolation backend is bundled and none has been verified. `runTrustedProcess` is not a sandbox: use it only with executables you chose and installed. See the [runtime isolation contract](https://github.com/getaidex/aidex/blob/main/docs/security/aidex-shield-architecture.md).

## Limitations

- No OS sandbox, CPU quota or memory quota.
- Never installs or discovers executables.

## Related packages

- [`@aidex/media`](https://github.com/getaidex/aidex/tree/main/packages/media): media capabilities built on this

## License

MIT. See [LICENSE](https://github.com/getaidex/aidex/blob/main/LICENSE).
