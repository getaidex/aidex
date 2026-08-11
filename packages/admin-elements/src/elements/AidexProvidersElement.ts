import type { AdminSnapshot, ProviderSummary } from '@aidex/admin';
import { AidexElement } from '../AidexElement.js';
import { el, styleSheet } from '../dom.js';

function describeCapabilities(provider: ProviderSummary): string {
  if (!provider.capabilities) {
    return provider.resolutionError ? `unresolved (${provider.resolutionError})` : 'unknown';
  }
  const supported = Object.entries(provider.capabilities)
    .filter(([, isSupported]) => isSupported)
    .map(([capability]) => capability);
  return supported.length > 0 ? supported.join(', ') : 'none';
}

/**
 * `<aidex-providers>` — capability discovery per connection, including the
 * gateway-routing flags (`model-routing`/`provider-routing`) that
 * distinguish a routing-capable gateway (e.g. OpenRouter) from a
 * single-vendor provider. Read-only; capability discovery has no commands.
 */
export class AidexProvidersElement extends AidexElement {
  protected render(snapshot: AdminSnapshot): void {
    const list = el(
      'ul',
      { attrs: { 'data-testid': 'aidex-providers-list' } },
      snapshot.providers.map((provider) =>
        el(
          'li',
          { attrs: { 'data-testid': `aidex-providers-item-${provider.connectionId}` } },
          [`${provider.connectionId} (${provider.providerType}): ${describeCapabilities(provider)}`]
        )
      )
    );

    this.shadow.replaceChildren(styleSheet(), el('h2', { text: 'Providers' }), list);
  }
}

if (!customElements.get('aidex-providers')) {
  customElements.define('aidex-providers', AidexProvidersElement);
}
