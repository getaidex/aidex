# `@aidex/mcp` API reference

Version 2.0.0. These exports complement the [package README](https://github.com/getaidex/aidex/tree/main/packages/mcp#readme), which covers installation, the main API and limitations.

| Export | Purpose |
| --- | --- |
| `JSONRPC_VERSION` | `2.0` |
| `JsonRpcErrorCode` | Standard error code constants |
| `JsonRpcErrorCodeValue` | One of those codes |
| `JsonRpcErrorObject` | The `error` member |
| `JsonRpcErrorResponse` | Error response |
| `JsonRpcId` | Request id |
| `JsonRpcNotificationMessage` | Notification |
| `JsonRpcRequestMessage` | Request |
| `JsonRpcResponse` | Success or error response |
| `JsonRpcSuccessResponse` | Success response |
| `MCPContentBlock` | One block of a tool result |
| `MCPMessage` | A message on a transport |
| `MCPPrompt` | A prompt you register |
| `MCPPromptArgument` | One prompt argument |
| `MCPPromptMessage` | One message a prompt returns |
| `MCPProtocolHandlerDeps` | Registries the protocol handler uses |
| `MCPResource` | A resource you register |
| `MCPResourceContent` | What reading a resource returns |
| `MCPServerConfig` | Constructor options of `MCPServer` |
| `MCPServerMetadata` | Server name, version and capabilities |
| `MCPTool` | A tool you register |
| `MCPToolResult` | What a tool returns |
| `StdioTransportConfig` | Input and output streams |
| `buildParseErrorResponse` | Builds the response for unreadable input |

## Declarations

```ts
const JSONRPC_VERSION = "2.0";

const JsonRpcErrorCode: {
    readonly ParseError: -32700;
    readonly InvalidRequest: -32600;
    readonly MethodNotFound: -32601;
    readonly InvalidParams: -32602;
    readonly InternalError: -32603;
};

type JsonRpcErrorCodeValue = (typeof JsonRpcErrorCode)[keyof typeof JsonRpcErrorCode];

interface JsonRpcErrorObject {
    readonly code: number;
    readonly message: string;
    readonly data?: unknown;
}

interface JsonRpcErrorResponse {
    readonly jsonrpc: '2.0';
    readonly id: JsonRpcId;
    readonly error: JsonRpcErrorObject;
}

type JsonRpcId = string | number | null;

interface JsonRpcNotificationMessage {
    readonly jsonrpc: '2.0';
    readonly method: string;
    readonly params?: unknown;
}

interface JsonRpcRequestMessage {
    readonly jsonrpc: '2.0';
    readonly id: JsonRpcId;
    readonly method: string;
    readonly params?: unknown;
}

type JsonRpcResponse = JsonRpcSuccessResponse | JsonRpcErrorResponse;

interface JsonRpcSuccessResponse {
    readonly jsonrpc: '2.0';
    readonly id: JsonRpcId;
    readonly result: unknown;
}

interface MCPContentBlock {
    readonly type: 'text';
    readonly text: string;
}

interface MCPMessage {
    readonly [key: string]: unknown;
}

interface MCPPrompt {
    readonly name: string;
    readonly description?: string;
    readonly arguments?: readonly MCPPromptArgument[];
    get(args?: Record<string, string>): Promise<readonly MCPPromptMessage[]>;
}

interface MCPPromptArgument {
    readonly name: string;
    readonly description?: string;
    readonly required?: boolean;
}

interface MCPPromptMessage {
    readonly role: 'user' | 'assistant';
    readonly content: MCPContentBlock;
}

interface MCPProtocolHandlerDeps {
    readonly tools: MCPToolRegistry;
    readonly resources: MCPResourceRegistry;
    readonly prompts: MCPPromptRegistry;
    readonly getMetadata: () => MCPServerMetadata;
}

interface MCPResource {
    readonly uri: string;
    readonly name: string;
    readonly description?: string;
    readonly mimeType?: string;
    read(): Promise<MCPResourceContent>;
}

interface MCPResourceContent {
    readonly uri: string;
    readonly mimeType?: string;
    readonly text?: string;
}

interface MCPServerConfig {
    readonly name: string;
    readonly version: string;
    readonly description?: string;
    readonly transport: MCPTransport;
    readonly logger?: ILogger;
}

interface MCPServerMetadata {
    readonly name: string;
    readonly version: string;
    readonly description?: string;
    readonly protocolVersion: string;
    readonly capabilities: {
        readonly tools: boolean;
        readonly resources: boolean;
        readonly prompts: boolean;
    };
}

interface MCPTool<TInput = unknown> {
    readonly name: string;
    readonly description?: string;
    readonly inputSchema?: Record<string, unknown>;
    execute(input: TInput): Promise<MCPToolResult>;
}

interface MCPToolResult {
    readonly content: readonly MCPContentBlock[];
    readonly isError?: boolean;
}

interface StdioTransportConfig {
    readonly input?: Readable;
    readonly output?: Writable;
}

function buildParseErrorResponse(message: string): JsonRpcErrorResponse;
```
