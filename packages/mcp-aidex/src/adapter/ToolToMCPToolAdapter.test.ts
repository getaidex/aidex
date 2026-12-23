import { describe, expect, it } from 'vitest';
import { ToolRegistry } from '@aidex/tools';
import { ToolToMCPToolAdapter } from './ToolToMCPToolAdapter.js';

describe('ToolToMCPToolAdapter', () => {
  it('routes execution through ToolRegistry permission checks', async () => {
    const registry = new ToolRegistry();
    registry.register({ id: 'secure', name: 'Secure', description: 'secure', permissions: ['asset:read'], execute: async () => ({ ok: true }) });
    const denied = await new ToolToMCPToolAdapter({ registry, toolId: 'secure' }).execute({});
    expect(denied.isError).toBe(true);
    const allowed = await new ToolToMCPToolAdapter({ registry, toolId: 'secure', grantedPermissions: ['asset:read'] }).execute({});
    expect(allowed.isError).toBeUndefined();
  });
});
