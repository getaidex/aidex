# @aidex/tools

A permission-gated registry for tools that engines and models can call.

[Documentation](https://getaidex.github.io/aidex/packages/tools) · [All packages](https://github.com/getaidex/aidex#package-ecosystem) · [Changelog](https://github.com/getaidex/aidex/blob/main/CHANGELOG.md) · [Issues](https://github.com/getaidex/aidex/issues)

This README documents version 2.0.0. `npm view @aidex/tools version` shows the version npm serves.

## When to use it

Use it to register functions once and require explicit permissions before they run.

## Installation

```sh
npm install @aidex/tools
```

## Quick start

```ts
import { ToolRegistry } from '@aidex/tools';

const tools = new ToolRegistry();
tools.register({
  id: 'math.add', name: 'Add', description: 'Adds two numbers', permissions: ['math:use'],
  async execute(input) {
    const { a, b } = input as { a: number; b: number };
    return a + b;
  },
});

console.log(await tools.execute('math.add', { a: 2, b: 3 }, ['math:use'])); // 5
```

## Capabilities

- Register, list and execute tools
- Permission check on every execution
- `trusted-host-only` marking for tools that must not reach agents or MCP

## API overview

`ToolRegistry`, the `Tool` contract, `ToolNotFoundError`, `ToolPermissionDeniedError`.

## Compatibility

- **Runtime:** Isomorphic. Runs in Node.js and bundles for the browser.
- **Node.js:** >=20.19.0
- **Modules:** ESM and CommonJS, with TypeScript declarations

## Security

Permissions are strings that your host grants. The registry does not authenticate callers. `inputSchema` is descriptive and is not validated here.

## Limitations

- No sandbox. A tool runs with full process trust.

## Related packages

- [`@aidex/providers`](https://github.com/getaidex/aidex/tree/main/packages/providers): tool calling
- [`@aidex/mcp-aidex`](https://github.com/getaidex/aidex/tree/main/packages/mcp-aidex): expose tools over MCP

## License

MIT. See [LICENSE](https://github.com/getaidex/aidex/blob/main/LICENSE).
