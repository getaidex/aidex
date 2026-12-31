# @aidex/mcp

A Model Context Protocol server foundation with stdio transport and tool, resource and prompt registries.

[Documentation](https://getaidex.github.io/aidex/packages/mcp) · [All packages](https://github.com/getaidex/aidex#package-ecosystem) · [Changelog](https://github.com/getaidex/aidex/blob/main/CHANGELOG.md) · [Issues](https://github.com/getaidex/aidex/issues)

## When to use it

Use it to serve your own tools, resources and prompts to an MCP client.

## Installation

```sh
npm install @aidex/mcp
```

## Quick start

```ts
import { MCPServer, StdioTransport } from '@aidex/mcp';

const server = new MCPServer({ name: 'demo', version: '1.0.0', transport: new StdioTransport() });

server.tools.register({
  name: 'ping',
  description: 'Replies with pong',
  async execute() {
    return { content: [{ type: 'text', text: 'pong' }] };
  },
});

await server.start();
```

## Capabilities

- `MCPServer` with tool, resource and prompt registries
- JSON-RPC 2.0 message handling
- Stdio transport; other transports implement `MCPTransport`

## API overview

`MCPServer`, `MCPProtocolHandler`, `MCPToolRegistry`, `MCPResourceRegistry`, `MCPPromptRegistry`, `StdioTransport` and error types.

## Configuration

`new MCPServer({ name, version, description?, transport, logger? })`.

## Compatibility

- **Runtime:** Node.js (the stdio transport uses `node:readline`).
- **Node.js:** >=20.19.0
- **Modules:** ESM and CommonJS, with TypeScript declarations

## Security

There is no per-caller authorization. Any connected client can call every registered tool. Do not serve untrusted or multi-tenant clients. `inputSchema` is advertised to clients but not validated.

## Limitations

- Stdio is the only bundled transport.

## Related packages

- [`@aidex/mcp-aidex`](https://github.com/getaidex/aidex/tree/main/packages/mcp-aidex): expose Aidex engines and tools

## License

MIT. See [LICENSE](https://github.com/getaidex/aidex/blob/main/LICENSE).
