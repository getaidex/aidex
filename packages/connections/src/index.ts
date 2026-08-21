export { ConnectionManager } from './manager/ConnectionManager.js';
export type {
  UpdateConnectionInput,
  ResolveOptions,
  ConnectionManagerConfig,
  ConnectionHealthCheckOptions,
  ConnectionHealthCheckResult,
} from './manager/ConnectionManager.js';
export type { Connection } from './types/Connection.js';
export type { RegisterConnectionInput } from './types/RegisterConnectionInput.js';
export type { ProviderFactory } from './types/ProviderFactory.js';
export { ConnectionNotFoundError } from './errors/ConnectionNotFoundError.js';
export { DisabledConnectionError } from './errors/DisabledConnectionError.js';
export { InvalidConnectionConfigError } from './errors/InvalidConnectionConfigError.js';
export { ProviderFactoryNotFoundError } from './errors/ProviderFactoryNotFoundError.js';
export type { ConnectionStore, StoredConnectionRecord } from './store/ConnectionStore.js';
export { InMemoryConnectionStore } from './store/InMemoryConnectionStore.js';
