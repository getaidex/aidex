/**
 * Narrates the same wiring AdminPanelVue.test.ts renders — Admin state
 * exposed through @aidex/admin-vue's useAdmin() composable, backed by the
 * exact ConnectionManager + AIFeatureControl + ObservabilityBus feeding
 * both AdminController (read/command layer) and Aidex (execution) —
 * without needing a browser. Per @aidex/admin-vue's own documented usage,
 * commands are called directly on the controller — useAdmin() only
 * exposes the reactive snapshot, it never wraps commands — so this script
 * reads state through useAdmin() and issues commands through
 * AdminController, exactly as a real Vue application would.
 */
import { AIDisabledError } from '@aidex/ai-control';
import { useAdmin } from '@aidex/admin-vue';
import { buildDemo, runAI, STRATEGY_NAME, withScope, resolveThemeStylesheet } from './setup.js';

async function main() {
  const demo = buildDemo();
  const { result: snapshot, dispose } = withScope(() => useAdmin(demo.admin));

  console.log('Theme stylesheet resolved at:', resolveThemeStylesheet());
  console.log('Initial snapshot:', snapshot.value);

  console.log('\n1. Running AI while enabled...');
  console.log('   Result:', await runAI(demo, 'why is the sky blue?'));

  console.log('\n2. Disabling AI globally via AdminController (useAdmin reflects it reactively)...');
  demo.admin.setAIEnabled(false);
  console.log('   Snapshot health:', snapshot.value.health);

  console.log('\n3. Attempting execution while disabled...');
  try {
    await runAI(demo, 'this should not run');
    console.log('   Unexpected: execution succeeded while disabled.');
  } catch (error) {
    console.log('   Rejected as expected:', error instanceof AIDisabledError ? error.message : error);
  }

  console.log('\n4. Re-enabling AI...');
  demo.admin.setAIEnabled(true);
  console.log('   Result:', await runAI(demo, 'why is the sky blue?'));

  console.log(`\n5. Disabling just the "${STRATEGY_NAME}" feature (global stays enabled)...`);
  demo.admin.setFeatureEnabled(STRATEGY_NAME, false);
  try {
    await runAI(demo, 'this should also be blocked');
    console.log('   Unexpected: execution succeeded while the feature was disabled.');
  } catch (error) {
    console.log('   Rejected as expected:', error instanceof AIDisabledError ? error.message : error);
  }
  demo.admin.clearFeatureOverride(STRATEGY_NAME);

  console.log('\n6. Final Admin snapshot:');
  console.log(snapshot.value);

  dispose();
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
