// @vitest-environment jsdom
/**
 * Proves the documented Vue integration actually works: useAdmin()
 * (@aidex/admin-vue) and the hosted <aidex-control-center> Web Component
 * (@aidex/admin-elements) both observe the same AdminController — no
 * second store — exactly as packages/admin-vue's own
 * ControlCenterHosting.test.ts already proves for that package in
 * isolation. This test exercises the same integration through this
 * example's own demo wiring (setup.ts).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AIDisabledError } from '@aidex/ai-control';
import '@aidex/admin-elements';
import type { AidexControlCenterElement } from '@aidex/admin-elements';
import { useAdmin } from '@aidex/admin-vue';
import { buildDemo, runAI, STRATEGY_NAME, withScope, resolveThemeStylesheet, type AdminPanelDemo } from './setup.js';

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

describe('Vue Admin Panel example — @aidex/admin-vue integration', () => {
  it('1. useAdmin() initializes over a real AdminController without throwing', () => {
    const demo = buildDemo();
    const { result: snapshot, dispose } = withScope(() => useAdmin(demo.admin));

    expect(snapshot.value).toEqual(demo.admin.getSnapshot());
    dispose();
  });

  it('2. renders the AI Control Center, and useAdmin() reads the same initial state as the hosted shell', () => {
    const demo = buildDemo();
    const { result: snapshot, dispose } = withScope(() => useAdmin(demo.admin));
    const shell = mountShell(demo);

    expect(healthText(shell)).toBe('Operational');
    expect(snapshot.value.health).toBe('ok');

    shell.remove();
    dispose();
  });

  it('3. a command issued through AdminController (the way @aidex/admin-vue documents it — useAdmin never wraps commands) updates both useAdmin() and the hosted Control Center', () => {
    const demo = buildDemo();
    const { result: snapshot, dispose } = withScope(() => useAdmin(demo.admin));
    const shell = mountShell(demo);

    demo.admin.setAIEnabled(false);

    expect(snapshot.value.aiControl.enabled).toBe(false);
    expect(healthText(shell)).toBe('AI Disabled');

    shell.remove();
    dispose();
  });

  it('4. AI disabled blocks execution before the provider is ever called, then re-enabling works immediately', async () => {
    const demo = buildDemo();

    demo.admin.setAIEnabled(false);
    await expect(runAI(demo, 'should be blocked')).rejects.toBeInstanceOf(AIDisabledError);

    demo.admin.setAIEnabled(true);
    await expect(runAI(demo, 'why is the sky blue?')).resolves.toBe('stub:why is the sky blue?');
  });

  it('5. a feature-level override is independent of the global flag', async () => {
    const demo = buildDemo();

    demo.admin.setFeatureEnabled(STRATEGY_NAME, false);
    await expect(runAI(demo, 'should be blocked')).rejects.toBeInstanceOf(AIDisabledError);
    expect(demo.admin.getSnapshot().aiControl.enabled).toBe(true);

    demo.admin.clearFeatureOverride(STRATEGY_NAME);
    await expect(runAI(demo, 'why is the sky blue?')).resolves.toBe('stub:why is the sky blue?');
  });

  it('6. @aidex/admin-theme/tokens.css resolves and defines the documented design tokens', () => {
    const path = resolveThemeStylesheet();
    expect(path).toMatch(/tokens\.css$/);

    const css = readFileSync(path, 'utf8');
    expect(css).toContain('--aidex-surface');
  });
});
