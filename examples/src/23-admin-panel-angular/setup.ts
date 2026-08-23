/**
 * The exact composition boilerplate a real application would write —
 * shared by index.ts (the runnable narration) and
 * AdminPanelAngular.test.ts, so both exercise identical wiring. Nothing
 * here is specific to Angular; @aidex/admin-angular only enters at the
 * AdminService/element layer, mirroring 21-admin-panel's own split.
 */
import { createRequire } from 'node:module';
import { Aidex } from '@aidex/core';
import { ConnectionManager } from '@aidex/connections';
import { AIFeatureControlPlugin, InMemoryAIFeatureControl } from '@aidex/ai-control';
import { ObservabilityBus } from '@aidex/observability';
import { AdminController } from '@aidex/admin';
import { StubProvider } from '@aidex/providers';
import { TextGenerationStrategy } from '@aidex/strategies';
import type { DestroyRef } from '@angular/core';

export const CONNECTION_ID = 'primary';
export const STRATEGY_NAME = 'text-generation';

export interface AdminPanelDemo {
  connectionManager: ConnectionManager;
  aiControl: InMemoryAIFeatureControl;
  observability: ObservabilityBus;
  admin: AdminController;
  aidex: Aidex;
}

/**
 * StubProvider is deterministic and offline — no API key required, same
 * choice 21-admin-panel's setup makes.
 */
export function buildDemo(): AdminPanelDemo {
  const connectionManager = new ConnectionManager();
  connectionManager.registerProviderFactory('stub', () => new StubProvider());
  connectionManager.register({ id: CONNECTION_ID, providerType: 'stub', config: {} });

  const aiControl = new InMemoryAIFeatureControl();
  const observability = new ObservabilityBus();

  const provider = connectionManager.resolve(CONNECTION_ID);
  const aidex = new Aidex({ provider, plugins: [new AIFeatureControlPlugin(aiControl)] });
  aidex.registerStrategy(new TextGenerationStrategy());

  const admin = new AdminController({ connectionManager, aiControl, observability });

  return { connectionManager, aiControl, observability, admin, aidex };
}

export async function runAI(demo: AdminPanelDemo, input: string): Promise<string> {
  try {
    const result = await demo.aidex.execute<string>({ strategy: STRATEGY_NAME, input });
    demo.observability.trackTokens({ totalTokens: result.length });
    return result;
  } catch (error) {
    demo.observability.trackError({ error });
    throw error;
  }
}

/**
 * No real Angular application is bootstrapped here (no NgModule, no
 * platformBrowser, no zone.js) — this repository's own Angular adapter
 * tests (packages/admin-angular/src/ControlCenterHosting.test.ts) already
 * establish that AdminService needs only a DestroyRef, not a full DI
 * container, so a hand-rolled one is the same convention this example
 * follows rather than inventing a heavier one.
 */
export class FakeDestroyRef implements DestroyRef {
  private callbacks: Array<() => void> = [];
  private isDestroyed = false;

  get destroyed(): boolean {
    return this.isDestroyed;
  }

  onDestroy(callback: () => void): () => void {
    this.callbacks.push(callback);
    return () => {
      this.callbacks = this.callbacks.filter((registered) => registered !== callback);
    };
  }

  destroy(): void {
    this.isDestroyed = true;
    for (const callback of this.callbacks) {
      callback();
    }
  }
}

/**
 * Resolves @aidex/admin-theme's stylesheet the same way a bundler would
 * for `import '@aidex/admin-theme/tokens.css'` — a raw CSS import has no
 * TypeScript module type, so this package's plain `tsc -b` build (no
 * bundler) can't compile a literal `import` statement for it. Node's own
 * module resolution proves the export is real and loadable without one.
 */
export function resolveThemeStylesheet(): string {
  const require = createRequire(import.meta.url);
  return require.resolve('@aidex/admin-theme/tokens.css');
}
