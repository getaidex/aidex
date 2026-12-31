import { describe, expect, it } from 'vitest';
import { MCPServer } from '@aidex/mcp';
import { ToolRegistry } from '@aidex/tools';
import { ToolToMCPToolAdapter } from './adapter/ToolToMCPToolAdapter.js';

// Backs the MCP statements in docs/release/2.0.0-release-scope.md.
describe('release scope: MCP tool exposure', () => {
  const registry = new ToolRegistry();
  registry.register({ id: 'scoped', name: 'scoped', permissions: ['filesystem:read'], execute: async () => 'ran' });
  registry.register({ id: 'host-only', name: 'host-only', exposure: 'trusted-host-only', execute: async () => 'ran' });

  it('registers no tool unless the host does', () => {
    expect(new MCPServer({ name: 'probe', version: '1.0.0' }).tools.list()).toHaveLength(0);
  });

  it('refuses a permissioned tool without the host grant', async () => {
    expect((await new ToolToMCPToolAdapter({ registry, toolId: 'scoped' }).execute({})).isError).toBe(true);
    const granted = new ToolToMCPToolAdapter({ registry, toolId: 'scoped', grantedPermissions: ['filesystem:read'] });
    expect((await granted.execute({})).isError).toBeUndefined();
  });

  it('refuses a trusted-host-only tool', () => {
    expect(() => new ToolToMCPToolAdapter({ registry, toolId: 'host-only' })).toThrow(/cannot be exposed/);
  });
});
