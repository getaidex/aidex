/**
 * 22 — Connection Manager: Multi-Provider Wiring
 *
 * ConnectionManager's `providerType` is a plain, unconstrained string —
 * adding OpenAI/Claude/OpenRouter support needs no change to
 * @aidex/connections, only registering a ProviderFactory per type here, at
 * the application-composition layer. Credentials stay opaque: get()/list()
 * never expose the config each connection was registered with.
 */
import { ConnectionManager } from '@aidex/connections';
import { ClaudeProvider, OpenAIProvider, OpenRouterProvider } from '@aidex/providers';

async function main() {
  const manager = new ConnectionManager();

  manager.registerProviderFactory('openai', (config) => new OpenAIProvider(config));
  manager.registerProviderFactory('claude', (config) => new ClaudeProvider(config));
  manager.registerProviderFactory('openrouter', (config) => new OpenRouterProvider(config));

  manager.register({
    id: 'primary-openai',
    providerType: 'openai',
    config: { apiKey: process.env.OPENAI_API_KEY, model: 'gpt-5-nano' },
  });
  manager.register({
    id: 'primary-openrouter-auto',
    providerType: 'openrouter',
    config: { apiKey: process.env.OPENROUTER_API_KEY, routing: { mode: 'auto' } },
  });

  console.log('Registered connections (config is never exposed here):');
  for (const connection of manager.list()) {
    console.log(`  ${connection.id} → providerType=${connection.providerType}, enabled=${connection.enabled}`);
  }

  const provider = manager.resolve('primary-openrouter-auto');
  console.log(`Resolved provider name from connection: ${provider.name}`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
