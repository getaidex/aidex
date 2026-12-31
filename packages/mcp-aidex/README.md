# @aidex/mcp-aidex

Exposes Aidex engines and registered tools as Model Context Protocol tools.

[Documentation](https://getaidex.github.io/aidex/packages/mcp-aidex) · [All packages](https://github.com/getaidex/aidex#package-ecosystem) · [Changelog](https://github.com/getaidex/aidex/blob/main/CHANGELOG.md) · [Issues](https://github.com/getaidex/aidex/issues)

This README documents version 2.0.0. `npm view @aidex/mcp-aidex version` shows the version npm serves.

## When to use it

Use it when you already have engines or tools and want MCP clients to call them.

## Installation

```sh
npm install @aidex/mcp-aidex @aidex/mcp @aidex/engines @aidex/core
```

## Quick start

```ts
import { MCPServer, StdioTransport } from '@aidex/mcp';
import { MCPAidexAdapter } from '@aidex/mcp-aidex';
import { StubProvider } from '@aidex/providers';

const provider = new StubProvider();
const server = new MCPServer({ name: 'aidex', version: '1.0.0', transport: new StdioTransport() });
const adapter = new MCPAidexAdapter({ mcpServer: server, context: { config: { provider }, provider } });

adapter.registerEngine({
  id: 'text.echo', name: 'Echo', description: 'Echoes input', version: '1.0.0',
  async execute(context) {
    return context.request?.input;
  },
});

await server.start();
```

## Capabilities

- Adapt one engine, a list, or a whole `EngineRegistry`
- Adapt `ToolRegistry` tools with host-fixed permission grants
- Refuse tools marked `trusted-host-only`

## API overview

`MCPAidexAdapter`, `EngineToMCPToolAdapter`, `EngineRegistryToMCPAdapter`, `ToolToMCPToolAdapter`, `executeAdaptedEngine`, `InvalidEngineError`.

## API reference

| Config type | Fields |
| --- | --- |
| `MCPAidexAdapterConfig` | `mcpServer`, `context` |
| `EngineToMCPToolAdapterConfig` | `context` |
| `EngineRegistryToMCPAdapterConfig` | `engineRegistry`, `mcpServer`, `context` |

`context` is the `ExecutionContext` that every adapted engine runs with. `MCPAidexAdapter` also offers `unregisterEngine(id)`, `hasEngine(id)`, `listRegisteredEngines()` and `clear()`.

All other exports are described in the [`@aidex/mcp-aidex` API reference](https://github.com/getaidex/aidex/blob/main/docs/api/mcp-aidex.md).

## Compatibility

- **Runtime:** Node.js when used with the stdio transport.
- **Node.js:** >=20.19.0
- **Modules:** ESM and CommonJS, with TypeScript declarations

## Security

Permission grants are fixed per adapter by the host. Tools without declared permissions, and all adapted engines, run for any client of the server. Do not serve untrusted or multi-tenant clients. Media capability tools are refused.

## Limitations

- No per-caller authorization.

## Related packages

- [`@aidex/mcp`](https://github.com/getaidex/aidex/tree/main/packages/mcp): the server
- [`@aidex/engines`](https://github.com/getaidex/aidex/tree/main/packages/engines): engines
- [`@aidex/tools`](https://github.com/getaidex/aidex/tree/main/packages/tools): tools

## License

MIT. See [LICENSE](https://github.com/getaidex/aidex/blob/main/LICENSE).
