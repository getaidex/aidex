import { describe, expect, it } from 'vitest';
import { ToolRegistry } from '@aidex/tools';
import { ToolToMCPToolAdapter } from './ToolToMCPToolAdapter.js';

describe('ToolToMCPToolAdapter', () => {
  it('refuses to expose a trusted-host-only tool even with its grant', () => {
    const registry = new ToolRegistry();
    registry.register({ id: 'local', name: 'Local', description: 'local', exposure: 'trusted-host-only',
      permissions: ['filesystem:read'], execute: async () => null });
    expect(() => new ToolToMCPToolAdapter({ registry, toolId: 'local', grantedPermissions: ['filesystem:read'] }))
      .toThrow('Trusted host-only');
  });

  it('routes execution through ToolRegistry permission checks', async () => {
    const registry = new ToolRegistry();
    registry.register({ id: 'secure', name: 'Secure', description: 'secure', permissions: ['asset:read'], execute: async () => ({ ok: true }) });
    const denied = await new ToolToMCPToolAdapter({ registry, toolId: 'secure' }).execute({});
    expect(denied.isError).toBe(true);
    const allowed = await new ToolToMCPToolAdapter({ registry, toolId: 'secure', grantedPermissions: ['asset:read'] }).execute({});
    expect(allowed.isError).toBeUndefined();
  });
});
