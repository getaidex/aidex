export { AidexElement } from './AidexElement.js';

// Each import below is for its module's side effect (registering its
// custom element) as well as its class export — importing '@aidex/admin-elements'
// registers all seven elements. A consumer wanting only one element's
// registration (and a smaller bundle) imports that element's module
// directly, e.g. `import '@aidex/admin-elements/dist/elements/AidexConnectionsElement.js'`
// is not a supported subpath export today — see README for the current
// all-or-nothing tradeoff and why it's accepted for this first release.
export { AidexAdminDashboardElement } from './elements/AidexAdminDashboardElement.js';
export { AidexAIControlElement } from './elements/AidexAIControlElement.js';
export { AidexConnectionsElement } from './elements/AidexConnectionsElement.js';
export { AidexProvidersElement } from './elements/AidexProvidersElement.js';
export { AidexHealthElement } from './elements/AidexHealthElement.js';
export { AidexObservabilityElement } from './elements/AidexObservabilityElement.js';
export { AidexExecutionsElement } from './elements/AidexExecutionsElement.js';
export { AidexRecentExecutionsElement } from './elements/AidexRecentExecutionsElement.js';
export { AidexOverviewElement } from './elements/AidexOverviewElement.js';
export { AidexRoutingActivityElement } from './elements/AidexRoutingActivityElement.js';
export { AidexGuardrailActivityElement } from './elements/AidexGuardrailActivityElement.js';
export { AidexControlCenterElement } from './elements/AidexControlCenterElement.js';
export type { ControlCenterSection } from './elements/AidexControlCenterElement.js';
export { AidexConnectionsGridElement } from './elements/AidexConnectionsGridElement.js';
export { AidexProvidersGridElement } from './elements/AidexProvidersGridElement.js';
export { AidexAIControlPanelElement } from './elements/AidexAIControlPanelElement.js';
export { AidexObservabilityPanelElement } from './elements/AidexObservabilityPanelElement.js';
export { AidexExecutionInspectorElement } from './elements/AidexExecutionInspectorElement.js';
