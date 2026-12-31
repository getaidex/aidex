import type { ResourceCatalog, ResourceStack } from '@aidex/catalog';
import { Workflow, WorkflowCancelledError, WorkflowExecutor } from '@aidex/workflow';
import { parseCreativeArtifact, type CreativeArtifact, type CreativeArtifactKind, type CreativeRecipe, type CreativeStep } from '../creative/CreativeRecipe.js';
import { SharedContentStudio } from '../creative/SharedContentStudio.js';

export type CreativeRunErrorCode =
  | 'not-executable' | 'unregistered-capability' | 'contract-mismatch' | 'invalid-input' | 'invalid-approval'
  | 'limit-exceeded' | 'timeout' | 'step-failed';

export class CreativeRunError extends Error {
  constructor(readonly code: CreativeRunErrorCode, message: string, readonly stepId?: string, readonly cause?: unknown) {
    super(message);
    this.name = 'CreativeRunError';
  }
}

export interface CreativeLibraryInput {
  readonly artifact: CreativeArtifact;
  /** A private copy; the store's bytes cannot be changed through it. */
  readonly bytes: Uint8Array;
}

export interface CreativeLibraryOutput {
  readonly bytes: Uint8Array;
  readonly mimeType: string;
}

/** A trusted function in the host's own code. Recipes can name it; they can never supply or load it. */
export interface CreativeLibraryFunction {
  readonly capability: string;
  readonly version: string;
  /** Artifact kinds of `input` followed by `with`, in order. */
  readonly inputs: readonly CreativeArtifactKind[];
  readonly output: CreativeArtifactKind;
  run(inputs: readonly CreativeLibraryInput[], context: { readonly signal: AbortSignal }): CreativeLibraryOutput | Promise<CreativeLibraryOutput>;
}

export interface CreativeLibrary {
  get(capability: string): CreativeLibraryFunction | undefined;
  readonly capabilities: readonly string[];
}

export function createCreativeLibrary(functions: readonly CreativeLibraryFunction[]): CreativeLibrary {
  const registered = new Map<string, CreativeLibraryFunction>();
  for (const entry of functions) {
    if (!entry || typeof entry.capability !== 'string' || typeof entry.run !== 'function' || registered.has(entry.capability)) {
      throw new CreativeRunError('contract-mismatch', 'Library functions need a unique capability and a run function');
    }
    registered.set(entry.capability, Object.freeze({
      capability: entry.capability, version: entry.version, inputs: Object.freeze([...entry.inputs]), output: entry.output,
      run: entry.run.bind(entry),
    }));
  }
  return Object.freeze({ get: (capability: string) => registered.get(capability), capabilities: Object.freeze([...registered.keys()]) });
}

/** Storage belongs to the host. The runner computes and checks every digest itself. */
export interface CreativeArtifactStore {
  read(artifact: CreativeArtifact, signal?: AbortSignal): Promise<Uint8Array>;
  /** Returns an opaque asset ID. Returning the same ID for the same content keeps resumed runs from duplicating files. */
  write(output: CreativeLibraryOutput & { readonly kind: CreativeArtifactKind; readonly sha256: string }, signal?: AbortSignal): Promise<string>;
}

/**
 * A reviewer's decision, bound to the exact recipe and the exact bytes reviewed.
 * The host authenticates the reviewer and protects stored approvals; this is not a signature.
 */
export interface CreativeApproval {
  readonly stepId: string;
  readonly recipeSha256: string;
  readonly inputSha256: readonly string[];
  readonly decision: 'approved' | 'rejected';
  readonly reviewer: string;
  /** Required when approved: the artifact the review produced. */
  readonly artifact?: CreativeArtifact;
}

export interface CreativePendingReview {
  readonly stepId: string;
  readonly instruction: string;
  readonly recipeSha256: string;
  readonly inputSha256: readonly string[];
  readonly inputs: readonly CreativeArtifact[];
  readonly expectedKind: CreativeArtifactKind;
}

export interface CreativeStepRecord {
  readonly step: string;
  readonly action: 'library' | 'review';
  readonly capability: string;
  readonly by: string;
  readonly inputSha256: readonly string[];
  readonly outputSha256: string;
}

export interface CreativeRunResult {
  readonly status: 'completed' | 'awaiting-review' | 'rejected';
  readonly recipe: { readonly id: string; readonly version: string; readonly sha256: string };
  readonly catalogSha256: string;
  /** Output artifacts produced so far, by slot. */
  readonly artifacts: Readonly<Record<string, CreativeArtifact>>;
  readonly provenance: readonly CreativeStepRecord[];
  readonly review?: CreativePendingReview;
  readonly rejected?: { readonly stepId: string; readonly reviewer: string };
}

export interface CreativeRunLimits {
  /** Per artifact. Default 32 MiB in, 16 MiB out. */
  readonly maxInputBytes?: number;
  readonly maxOutputBytes?: number;
  /** Per step. Default 30 s. It cannot interrupt synchronous code. */
  readonly timeoutMs?: number;
}

export interface CreativeRunOptions {
  readonly recipe: unknown;
  readonly catalog: ResourceCatalog;
  readonly library: CreativeLibrary;
  readonly store: CreativeArtifactStore;
  readonly inputs: Readonly<Record<string, CreativeArtifact>>;
  /** ISO timestamp used to judge whether catalog evidence is current. */
  readonly assessedAt: string;
  readonly stack?: ResourceStack;
  readonly approvals?: readonly CreativeApproval[];
  readonly signal?: AbortSignal;
  readonly limits?: CreativeRunLimits;
  readonly onStep?: (event: { readonly type: 'step-started' | 'step-completed' | 'step-failed'; readonly stepName: string }) => void;
}

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new Uint8Array(bytes));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** An in-memory store for tests, examples and single-process use. */
export function createMemoryArtifactStore() {
  const files = new Map<string, Uint8Array>();
  return {
    async put(kind: CreativeArtifactKind, content: Uint8Array | string): Promise<CreativeArtifact> {
      const bytes = typeof content === 'string' ? new TextEncoder().encode(content) : Uint8Array.from(content);
      const sha256 = await sha256Hex(bytes);
      files.set(sha256, bytes);
      return { assetId: sha256, kind, sha256 };
    },
    async read(artifact: CreativeArtifact): Promise<Uint8Array> {
      const bytes = files.get(artifact.assetId);
      if (!bytes) throw new Error('Unknown asset');
      return Uint8Array.from(bytes);
    },
    async write(output: CreativeLibraryOutput & { readonly sha256: string }): Promise<string> {
      files.set(output.sha256, Uint8Array.from(output.bytes));
      return output.sha256;
    },
  };
}

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonical((value as Record<string, unknown>)[key])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

function bound(value: number | undefined, fallback: number): number {
  if (value === undefined) return fallback;
  if (!Number.isInteger(value) || value <= 0) throw new CreativeRunError('limit-exceeded', 'Limits must be positive integers');
  return value;
}

/**
 * Runs a schema 2 recipe made of `library` and `review` steps.
 *
 * It refuses, before running anything, a recipe that is advisory, has a `protected` step (use `CreativeEngine`),
 * names an unregistered capability, or whose artifact kinds differ from the registered function.
 *
 * A review step without an approval pauses the run. To resume, call again with the same recipe and inputs plus
 * the approvals collected so far: library steps run again (they are expected to be deterministic), so an
 * approval only applies if the reviewed bytes are unchanged.
 */
export async function runCreativePlan(options: CreativeRunOptions): Promise<CreativeRunResult> {
  const { library, store, signal } = options;
  const maxInput = bound(options.limits?.maxInputBytes, 32 * 1024 * 1024);
  const maxOutput = bound(options.limits?.maxOutputBytes, 16 * 1024 * 1024);
  const timeoutMs = bound(options.limits?.timeoutMs, 30_000);
  const plan = new SharedContentStudio(options.catalog).plan(options.recipe, options.stack ?? {}, options.assessedAt);
  const recipe: CreativeRecipe = plan.recipe;
  if (plan.mode !== 'library-ready') {
    const blockers = [...new Set(plan.steps.flatMap((step) => step.blockers))].join(', ');
    throw new CreativeRunError('not-executable', `Recipe "${recipe.id}" is ${plan.mode}${blockers ? `: ${blockers}` : ''}`);
  }

  const slotKind = (slot: string): CreativeArtifactKind => recipe.inputs[slot] ?? recipe.outputs[slot];
  const slotsOf = (step: CreativeStep) => [step.input, ...(step.with ?? [])];
  const functions = new Map<string, CreativeLibraryFunction>();
  for (const step of recipe.steps.filter((entry) => entry.action === 'library')) {
    const entry = library.get(step.capability);
    if (!entry) throw new CreativeRunError('unregistered-capability', `No registered function for "${step.capability}"`, step.id);
    const slots = slotsOf(step);
    if (entry.inputs.length !== slots.length || slots.some((slot, i) => slotKind(slot) !== entry.inputs[i])
      || entry.output !== slotKind(step.output)) {
      throw new CreativeRunError('contract-mismatch', `"${step.capability}" does not match the step's artifact kinds`, step.id);
    }
    functions.set(step.id, entry);
  }

  const recipeSha256 = await sha256Hex(new TextEncoder().encode(canonical(recipe)));
  const approvals = new Map<string, CreativeApproval>();
  for (const approval of options.approvals ?? []) {
    const step = recipe.steps.find((entry) => entry.id === approval?.stepId);
    if (!step || step.action !== 'review' || approvals.has(step.id) || approval.recipeSha256 !== recipeSha256
      || (approval.decision !== 'approved' && approval.decision !== 'rejected')
      || typeof approval.reviewer !== 'string' || !approval.reviewer.trim() || !Array.isArray(approval.inputSha256)) {
      throw new CreativeRunError('invalid-approval', 'Approval does not match a review step of this recipe', approval?.stepId);
    }
    approvals.set(step.id, structuredClone(approval));
  }

  const names = Object.keys(recipe.inputs);
  if (!options.inputs || Object.keys(options.inputs).length !== names.length || !names.every((name) => Object.hasOwn(options.inputs, name))) {
    throw new CreativeRunError('invalid-input', `Recipe inputs are: ${names.join(', ')}`);
  }

  async function load(value: unknown, kind: CreativeArtifactKind, stepId?: string): Promise<CreativeLibraryInput> {
    let artifact: CreativeArtifact;
    let bytes: Uint8Array;
    try {
      artifact = parseCreativeArtifact(value, kind);
      bytes = await store.read(artifact, signal);
    } catch (error) {
      throw new CreativeRunError('invalid-input', `Unreadable or invalid ${kind} artifact`, stepId, error);
    }
    if (bytes.byteLength > maxInput) throw new CreativeRunError('limit-exceeded', 'Artifact is over maxInputBytes', stepId);
    if (await sha256Hex(bytes) !== artifact.sha256) {
      throw new CreativeRunError('invalid-input', 'Artifact bytes do not match their digest', stepId);
    }
    return { artifact, bytes: Uint8Array.from(bytes) };
  }

  const current = new Map<string, CreativeArtifact>();
  for (const name of names) current.set(name, (await load(options.inputs[name], recipe.inputs[name])).artifact);

  const artifacts: Record<string, CreativeArtifact> = Object.create(null);
  const provenance: CreativeStepRecord[] = [];
  const used = new Set<string>();
  let review: CreativePendingReview | undefined;
  let rejected: CreativeRunResult['rejected'];

  async function call(entry: CreativeLibraryFunction, step: CreativeStep, inputs: CreativeLibraryInput[]): Promise<CreativeLibraryOutput> {
    const controller = new AbortController();
    const abort = () => controller.abort();
    signal?.addEventListener('abort', abort, { once: true });
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        Promise.resolve(entry.run(inputs, { signal: controller.signal })),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => { controller.abort(); reject(new CreativeRunError('timeout', 'Step timed out', step.id)); }, timeoutMs);
        }),
      ]);
    } catch (error) {
      if (error instanceof CreativeRunError) throw error;
      const reason = error instanceof Error ? error.message : 'unknown error';
      throw new CreativeRunError('step-failed', `Step "${step.id}" failed: ${reason}`, step.id, error);
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', abort);
    }
  }

  const workflow = new Workflow(recipe.id);
  for (const step of recipe.steps) {
    workflow.addStep({
      name: step.id,
      execute: async () => {
        if (review || rejected) return;
        if (signal?.aborted) throw new WorkflowCancelledError(step.id);
        const inputs: CreativeLibraryInput[] = [];
        for (const slot of slotsOf(step)) inputs.push(await load(current.get(slot), slotKind(slot), step.id));
        const inputSha256 = inputs.map((input) => input.artifact.sha256);
        const kind = slotKind(step.output);
        let artifact: CreativeArtifact;
        let by: string;
        if (step.action === 'review') {
          const approval = approvals.get(step.id);
          if (!approval) {
            review = { stepId: step.id, instruction: step.instruction, recipeSha256, inputSha256,
              inputs: inputs.map((input) => input.artifact), expectedKind: kind };
            return;
          }
          if (approval.inputSha256.length !== inputSha256.length || approval.inputSha256.some((sha, i) => sha !== inputSha256[i])) {
            throw new CreativeRunError('invalid-approval', 'The reviewed artifacts have changed; review again', step.id);
          }
          used.add(step.id);
          if (approval.decision === 'rejected') {
            rejected = { stepId: step.id, reviewer: approval.reviewer };
            return;
          }
          artifact = (await load(approval.artifact, kind, step.id)).artifact;
          by = approval.reviewer;
        } else {
          const entry = functions.get(step.id)!;
          const output = await call(entry, step, inputs);
          if (signal?.aborted) throw new WorkflowCancelledError(step.id);
          if (!(output?.bytes instanceof Uint8Array) || typeof output.mimeType !== 'string' || !output.mimeType) {
            throw new CreativeRunError('contract-mismatch', 'A library function must return bytes and a MIME type', step.id);
          }
          if (output.bytes.byteLength > maxOutput) throw new CreativeRunError('limit-exceeded', 'Output is over maxOutputBytes', step.id);
          const bytes = Uint8Array.from(output.bytes);
          const sha256 = await sha256Hex(bytes);
          const assetId = await store.write({ bytes, mimeType: output.mimeType, kind, sha256 }, signal);
          artifact = parseCreativeArtifact({ assetId, kind, sha256 }, kind);
          by = `${entry.capability}@${entry.version}`;
        }
        current.set(step.output, artifact);
        artifacts[step.output] = artifact;
        provenance.push({ step: step.id, action: step.action === 'review' ? 'review' : 'library',
          capability: step.capability, by, inputSha256, outputSha256: artifact.sha256 });
      },
    });
  }
  await new WorkflowExecutor().execute(workflow, {}, {
    signal,
    onEvent: ({ type, stepName }) => {
      // Steps after a pause or rejection do nothing, so they are not reported.
      if (stepName && !review && !rejected && (type === 'step-started' || type === 'step-completed' || type === 'step-failed')) {
        options.onStep?.({ type, stepName });
      }
    },
  });
  if (!review && !rejected && used.size !== approvals.size) {
    throw new CreativeRunError('invalid-approval', 'An approval was supplied for a step that did not run');
  }
  return {
    status: rejected ? 'rejected' : review ? 'awaiting-review' : 'completed',
    recipe: { id: recipe.id, version: recipe.version, sha256: recipeSha256 },
    catalogSha256: plan.catalog.sha256,
    artifacts, provenance,
    ...(review ? { review } : {}), ...(rejected ? { rejected } : {}),
  };
}
