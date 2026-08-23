/**
 * Narrates the same wiring AdminPanelAngular.test.ts renders — Admin state
 * exposed through @aidex/admin-angular's AdminService, backed by the exact
 * ConnectionManager + AIFeatureControl + ObservabilityBus feeding both
 * AdminController (read/command layer) and Aidex (execution) — without
 * needing a browser. Every command below goes through AdminService, not
 * AdminController directly, so this proves the Angular adapter itself, the
 * same way 21-admin-panel's index.ts proves the kernel underneath it.
 */
import { AIDisabledError } from '@aidex/ai-control';
import { AdminService } from '@aidex/admin-angular';
import { buildDemo, runAI, STRATEGY_NAME, FakeDestroyRef, resolveThemeStylesheet } from './setup.js';

async function main() {
  const demo = buildDemo();
  const service = new AdminService(demo.admin, new FakeDestroyRef());

  console.log('Theme stylesheet resolved at:', resolveThemeStylesheet());
  console.log('Initial snapshot:', service.snapshot());

  console.log('\n1. Running AI while enabled...');
  console.log('   Result:', await runAI(demo, 'why is the sky blue?'));

  console.log('\n2. Disabling AI globally via AdminService...');
  service.setAIEnabled(false);
  console.log('   Snapshot health:', service.snapshot().health);

  console.log('\n3. Attempting execution while disabled...');
  try {
    await runAI(demo, 'this should not run');
    console.log('   Unexpected: execution succeeded while disabled.');
  } catch (error) {
    console.log('   Rejected as expected:', error instanceof AIDisabledError ? error.message : error);
  }

  console.log('\n4. Re-enabling AI...');
  service.setAIEnabled(true);
  console.log('   Result:', await runAI(demo, 'why is the sky blue?'));

  console.log(`\n5. Disabling just the "${STRATEGY_NAME}" feature (global stays enabled)...`);
  service.setFeatureEnabled(STRATEGY_NAME, false);
  try {
    await runAI(demo, 'this should also be blocked');
    console.log('   Unexpected: execution succeeded while the feature was disabled.');
  } catch (error) {
    console.log('   Rejected as expected:', error instanceof AIDisabledError ? error.message : error);
  }
  service.clearFeatureOverride(STRATEGY_NAME);

  console.log('\n6. Final Admin snapshot:');
  console.log(service.snapshot());
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
