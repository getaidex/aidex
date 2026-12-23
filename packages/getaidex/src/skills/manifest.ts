export interface SkillManifestEntry { readonly name: string; readonly version: string; readonly sha256: string; readonly content: string; }

export const OFFICIAL_SKILLS: readonly SkillManifestEntry[] = [
  { name: 'aidex-integration', version: '1.3.0', sha256: '215bcedcdd0f1ef3a1c460c972e86660f1f459f001bcdf6f44f449bf1de28cf3', content: 'Use public @aidex APIs. Preserve library-first boundaries and add cancellation, structured errors, permissions, and observability to execution paths.\n' },
  { name: 'aidex-capability-development', version: '1.3.0', sha256: '2f90adf9e65607f84e0f7356263aa5ca3c7d9e30de959593da178ff43c0dbc68', content: 'Build deterministic Tools through ToolRegistry with input validation, least-privilege permissions, structured results, and bounded external-process execution.\n' },
  { name: 'aidex-architecture-review', version: '1.3.0', sha256: '0be5dd2bdab43fae957f913e8b0ef5866d528424b2658379cbbb3ec41c2e8776', content: 'Review public contracts, package boundaries, browser/server compatibility, security, tests, and release contents. Report observed behavior separately from inference.\n' },
];
