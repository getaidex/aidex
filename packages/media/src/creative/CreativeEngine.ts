import { createHash } from 'node:crypto';
import type { ResourceCatalog, ResourceStack } from '@aidex/catalog';
import {
  bindProtectedExecution, type AuthenticatedPrincipal, type CapabilityGrant, type IsolatedResult,
  type ProtectedCapability, type ProtectedExecutionHost,
} from '@aidex/capabilities-runtime';
import { Workflow, WorkflowCancelledError, WorkflowExecutor, type WorkflowEvent } from '@aidex/workflow';
import { creativeCheck, creativeFields, parseCreativeArtifact, type CreativeArtifact } from './CreativeRecipe.js';
import { SharedContentStudio } from './SharedContentStudio.js';

export interface CreativeStepBinding {
  readonly host: ProtectedExecutionHost;
  readonly principal: AuthenticatedPrincipal;
  readonly grant: CapabilityGrant;
  readonly capability: ProtectedCapability;
  /** Trusted host interprets bounded output and verifies/stages its artifact. */
  verifyArtifact(result: IsolatedResult, signal?: AbortSignal): Promise<CreativeArtifact>;
}

export interface CreativeArtifactResult {
  readonly artifact: CreativeArtifact;
  readonly provenance: {
    readonly recipe: string;
    readonly recipeVersion: string;
    readonly catalogSha256: string;
    readonly step: string;
    readonly inputSha256: string;
    readonly resource: string;
    readonly resourceSha256: string;
  };
}

export interface CreativeExecutionOptions {
  readonly signal?: AbortSignal;
  readonly onEvent?: (event: Pick<WorkflowEvent, 'type' | 'stepName'>) => void;
}

/** Server-only orchestration of host-bound capabilities, using the existing workflow runner. */
export class CreativeEngine {
  private readonly studio: SharedContentStudio;

  constructor(catalog: ResourceCatalog) {
    this.studio = new SharedContentStudio(catalog);
  }

  async execute(recipe: unknown, stack: ResourceStack, assessedAt: string, inputs: unknown,
    bindings: ReadonlyMap<string, CreativeStepBinding>, options: CreativeExecutionOptions = {}
  ): Promise<Readonly<Record<string, CreativeArtifactResult>>> {
    const plan = this.studio.plan(recipe, stack, assessedAt);
    creativeCheck(plan.mode === 'host-preflight-required', 'Advisory creative recipe cannot execute');
    creativeCheck(Object.keys(creativeFields(inputs, Object.keys(plan.recipe.inputs))).length === Object.keys(plan.recipe.inputs).length,
      'Missing creative input');
    const artifacts = new Map(Object.entries(plan.recipe.inputs).map(([slot, kind]) =>
      [slot, parseCreativeArtifact((inputs as Record<string, unknown>)[slot], kind)]));
    const results: Record<string, CreativeArtifactResult> = Object.create(null);
    const workflow = new Workflow(plan.recipe.id);

    let scope: AuthenticatedPrincipal | undefined;
    // Preflight all known bindings before launching the first step.
    for (const [index, step] of plan.recipe.steps.entries()) {
      const binding = bindings.get(step.id);
      const resource = plan.steps[index].resource;
      creativeCheck(binding && resource && resource.artifactSha256, 'Missing protected creative binding');
      const definition = structuredClone(binding.capability);
      creativeCheck(definition.id === step.capability && definition.resource.id === resource.id
        && definition.resource.source === resource.source && definition.resource.revision === resource.revision
        && definition.resource.sha256 === resource.artifactSha256
        && definition.permissions.length === step.permissions.length
        && step.permissions.every((permission) => definition.permissions.includes(permission)), 'Protected creative binding mismatch');
      scope ??= { ...binding.principal };
      creativeCheck(binding.principal.principalId === scope.principalId && binding.principal.tenantId === scope.tenantId,
        'Creative bindings must share an authenticated scope');
      creativeCheck(binding.host.backend?.verifyIsolation(), 'Creative isolation unavailable');
      const trustedHost = binding.host;
      const principal = structuredClone(binding.principal);
      const grant = structuredClone(binding.grant);
      const verifyArtifact = binding.verifyArtifact;
      const resourceSha256 = resource.artifactSha256;
      workflow.addStep({
        name: step.id,
        execute: async () => {
          if (options.signal?.aborted) throw new WorkflowCancelledError(step.id);
          const input = artifacts.get(step.input);
          creativeCheck(input, 'Creative step input unavailable');
          try {
            const staging = {
              ...trustedHost.staging,
              inputTypes: Object.fromEntries(Object.entries(trustedHost.staging.inputTypes).map(([extension, verify]) =>
                [extension, (bytes: Uint8Array) => verify(Uint8Array.from(bytes))
                  && createHash('sha256').update(bytes).digest('hex') === input.sha256])),
            };
            const execute = bindProtectedExecution({
              staging,
              backend: trustedHost.backend,
              resolveAsset: trustedHost.resolveAsset.bind(trustedHost),
              getTrust: trustedHost.getTrust.bind(trustedHost),
              claimGrant: trustedHost.claimGrant.bind(trustedHost),
              isGrantActive: trustedHost.isGrantActive.bind(trustedHost),
              record: trustedHost.record.bind(trustedHost),
            }, principal, grant, definition, options.signal);
            const result = await execute({ assetId: input.assetId });
            creativeCheck(result.exitCode === 0, 'Protected creative step failed');
            const artifact = parseCreativeArtifact(await verifyArtifact.call(binding, result, options.signal), plan.recipe.outputs[step.output]);
            if (options.signal?.aborted) throw new WorkflowCancelledError(step.id);
            artifacts.set(step.output, artifact);
            results[step.output] = { artifact, provenance: {
              recipe: plan.recipe.id, recipeVersion: plan.recipe.version, catalogSha256: plan.catalog.sha256,
              step: step.id, inputSha256: input.sha256, resource: resource.id, resourceSha256,
            } };
          } catch {
            if (options.signal?.aborted) throw new WorkflowCancelledError(step.id);
            throw new Error('Creative step failed');
          }
        },
      });
    }
    // The protected runner handles abort and waits for cleanup. Do not race it here.
    await new WorkflowExecutor().execute(workflow, {}, {
      onEvent: ({ type, stepName }) => options.onEvent?.({ type, stepName }),
    });
    return results;
  }
}
