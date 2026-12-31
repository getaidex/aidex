import type { ToolRegistry } from '@aidex/tools';
import type { MCPTool, MCPToolResult } from '@aidex/mcp';

export interface ToolToMCPToolAdapterConfig { readonly registry: ToolRegistry; readonly toolId: string; readonly name?: string; readonly description?: string; readonly inputSchema?: Record<string, unknown>; readonly grantedPermissions?: readonly string[]; }

export class ToolToMCPToolAdapter implements MCPTool {
  readonly name: string;
  readonly description?: string;
  readonly inputSchema?: Record<string, unknown>;
  constructor(private readonly config: ToolToMCPToolAdapterConfig) {
    const tool = config.registry.get(config.toolId);
    if (!tool) throw new Error(`Unknown tool: ${config.toolId}`);
    if (tool.exposure === 'trusted-host-only') throw new Error('Trusted host-only tool cannot be exposed through MCP');
    this.name = config.name ?? tool.id;
    this.description = config.description ?? tool.description;
    this.inputSchema = config.inputSchema ?? tool.inputSchema;
  }
  async execute(input: unknown): Promise<MCPToolResult> {
    if (this.inputSchema?.type === 'object' && (input === null || typeof input !== 'object' || Array.isArray(input))) return { isError: true, content: [{ type: 'text', text: 'Tool input must be an object' }] };
    try {
      if (this.config.registry.get(this.config.toolId)?.exposure === 'trusted-host-only') {
        return { isError: true, content: [{ type: 'text', text: 'Trusted host-only tool cannot be exposed through MCP' }] };
      }
      const value = await this.config.registry.execute(this.config.toolId, input, this.config.grantedPermissions ?? []);
      return { content: [{ type: 'text', text: JSON.stringify(value) }] };
    } catch (error) {
      return { isError: true, content: [{ type: 'text', text: error instanceof Error ? error.message : 'Tool execution failed' }] };
    }
  }
}
