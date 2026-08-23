// @vitest-environment jsdom
/**
 * Proves the documented Angular integration actually works: AdminService
 * (@aidex/admin-angular) and the hosted <aidex-control-center> Web
 * Component (@aidex/admin-elements) both observe the same AdminController
 * — no second store — exactly as packages/admin-angular's own
 * ControlCenterHosting.test.ts already proves for that package in
 * isolation. This test exercises the same integration through this
 * example's own demo wiring (setup.ts).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AIDisabledError } from '@aidex/ai-control';
import '@aidex/admin-elements';
import type { AidexControlCenterElement } from '@aidex/admin-elements';
import { AdminService } from '@aidex/admin-angular';
import { buildDemo, runAI, STRATEGY_NAME, FakeDestroyRef, resolveThemeStylesheet, type AdminPanelDemo } from './setup.js';

function mountShell(demo: AdminPanelDemo): AidexControlCenterElement {
  const shell = document.createElement('aidex-control-center') as AidexControlCenterElement;
  document.body.append(shell);
  shell.controller = demo.admin;
  return shell;
}

function healthText(shell: AidexControlCenterElement): string | undefined {
  return (
    shell.shadowRoot
      ?.querySelector('aidex-overview')
      ?.shadowRoot?.querySelector('[data-testid="aidex-overview-health-value"]')
      ?.textContent ?? undefined
  );
}

describe('Angular Admin Panel example — @aidex/admin-angular integration', () => {
  it('1. AdminService initializes over a real AdminController without throwing', () => {
    const demo = buildDemo();
    expect(() => new AdminService(demo.admin, new FakeDestroyRef())).not.toThrow();
  });

  it('2. renders the AI Control Center, and AdminService reads the same initial state as the hosted shell', () => {
    const demo = buildDemo();
    const service = new AdminService(demo.admin, new FakeDestroyRef());
    const shell = mountShell(demo);

    expect(healthText(shell)).toBe('Operational');
    expect(service.snapshot().health).toBe('ok');

    shell.remove();
  });

  it('3. a command issued through AdminService (the Angular adapter, not AdminController directly) updates the hosted Control Center', () => {
    const demo = buildDemo();
    const service = new AdminService(demo.admin, new FakeDestroyRef());
    const shell = mountShell(demo);

    service.setAIEnabled(false);

    expect(service.snapshot().aiControl.enabled).toBe(false);
    expect(healthText(shell)).toBe('AI Disabled');

    shell.remove();
  });

  it('4. AI disabled via AdminService blocks execution before the provider is ever called, then re-enabling works immediately', async () => {
    const demo = buildDemo();
    const service = new AdminService(demo.admin, new FakeDestroyRef());

    service.setAIEnabled(false);
    await expect(runAI(demo, 'should be blocked')).rejects.toBeInstanceOf(AIDisabledError);

    service.setAIEnabled(true);
    await expect(runAI(demo, 'why is the sky blue?')).resolves.toBe('stub:why is the sky blue?');
  });

  it('5. a feature-level override via AdminService is independent of the global flag', async () => {
    const demo = buildDemo();
    const service = new AdminService(demo.admin, new FakeDestroyRef());

    service.setFeatureEnabled(STRATEGY_NAME, false);
    await expect(runAI(demo, 'should be blocked')).rejects.toBeInstanceOf(AIDisabledError);
    expect(service.snapshot().aiControl.enabled).toBe(true);

    service.clearFeatureOverride(STRATEGY_NAME);
    await expect(runAI(demo, 'why is the sky blue?')).resolves.toBe('stub:why is the sky blue?');
  });

  it('6. @aidex/admin-theme/tokens.css resolves and defines the documented design tokens', () => {
    const path = resolveThemeStylesheet();
    expect(path).toMatch(/tokens\.css$/);

    const css = readFileSync(path, 'utf8');
    expect(css).toContain('--aidex-surface');
  });
});
