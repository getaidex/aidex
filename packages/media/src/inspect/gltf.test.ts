import { describe, expect, it } from 'vitest';
import { checkGltfBudget, compareGltfInspections, GltfInspectionError, inspectGltf } from './index.js';

const rigged = {
  asset: { version: '2.0' },
  accessors: [{ count: 6 }, { count: 12 }, { count: 2, max: [1.5] }],
  meshes: [{ name: 'body', extras: { targetNames: ['smile'] }, primitives: [{ attributes: { POSITION: 0 }, indices: 1, targets: [{}, {}] }] }],
  nodes: [{ mesh: 0, skin: 0 }, { mesh: 0 }, { name: 'hip' }, { name: 'hand' }],
  skins: [{ joints: [2, 3] }],
  animations: [{ name: 'idle', channels: [{}], samplers: [{ input: 2 }] }],
  materials: [{}], textures: [{}], images: [{ uri: 'data:image/png;base64,AA==' }],
  extensionsUsed: ['KHR_materials_unlit'],
};

const json = (value: unknown) => new TextEncoder().encode(JSON.stringify(value));

function glb(value: unknown): Uint8Array {
  let text = JSON.stringify(value);
  while (text.length % 4) text += ' ';
  const chunk = new TextEncoder().encode(text);
  const out = new Uint8Array(20 + chunk.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, 0x46546c67, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, out.length, true);
  view.setUint32(12, chunk.length, true);
  view.setUint32(16, 0x4e4f534a, true);
  out.set(chunk, 20);
  return out;
}

describe('inspectGltf', () => {
  it('counts rig, animation, morph and geometry data', () => {
    const report = inspectGltf(json(rigged));
    expect(report.metrics).toMatchObject({
      triangles: 4, instancedTriangles: 8, vertices: 6, skins: 1, joints: 2,
      animations: 1, morphTargets: 2, images: 1, externalUris: 0,
    });
    expect(report.animations).toEqual([{ name: 'idle', channels: 1, duration: 1.5 }]);
    expect(report.morphs).toEqual([{ mesh: 'body', targets: 2, names: ['smile', 'target#1'] }]);
    expect(report.jointNames).toEqual(['hand', 'hip']);
    expect(report.problems).toEqual([]);
  });

  it('reads a GLB, including from an offset view', () => {
    const bytes = glb(rigged);
    const padded = new Uint8Array(bytes.length + 3);
    padded.set(bytes, 3);
    expect(inspectGltf(padded.subarray(3))).toMatchObject({ format: 'glb', metrics: { triangles: 4 } });
  });

  it('reports external references and missing data instead of hiding them', () => {
    const report = inspectGltf(json({
      asset: { version: '2.0' }, buffers: [{ uri: 'https://example.com/a.bin' }],
      meshes: [{ primitives: [{ attributes: { POSITION: 9 } }] }], nodes: [{ mesh: 4 }],
      animations: [{ samplers: [{ input: 0 }] }],
    }));
    expect(report.metrics.externalUris).toBe(1);
    expect(report.animations[0].duration).toBeNull();
    expect(report.problems.length).toBe(3);
  });

  it('counts triangle strips and ignores lines', () => {
    const report = inspectGltf(json({
      asset: { version: '2.0' }, accessors: [{ count: 5 }],
      meshes: [{ primitives: [{ attributes: { POSITION: 0 }, mode: 5 }, { attributes: { POSITION: 0 }, mode: 1 }] }],
    }));
    expect(report.metrics).toMatchObject({ triangles: 3, vertices: 5 });
  });

  it.each([
    ['not json', new TextEncoder().encode('nope')],
    ['glTF 1.0', json({ asset: { version: '1.0' } })],
    ['wrong container type', json({ asset: { version: '2.0' }, meshes: {} })],
    ['null entry', json({ asset: { version: '2.0' }, nodes: [null] })],
    ['truncated GLB', glb(rigged).subarray(0, 40)],
    ['header only', glb(rigged).subarray(0, 12)],
  ])('rejects %s', (_name, bytes) => {
    expect(() => inspectGltf(bytes)).toThrow(GltfInspectionError);
  });

  it('enforces size limits and input type', () => {
    expect(() => inspectGltf(json(rigged), { maxBytes: 10 })).toThrow('size limit');
    expect(() => inspectGltf(json(rigged), { maxJsonBytes: 10 })).toThrow('size limit');
    expect(() => inspectGltf('{}' as unknown as Uint8Array)).toThrow(GltfInspectionError);
  });

  it('handles deeply nested extras without recursion', () => {
    let text = '0';
    for (let i = 0; i < 3000; i += 1) text = `[${text}]`;
    const bytes = new TextEncoder().encode(`{"asset":{"version":"2.0"},"extras":${text}}`);
    expect(inspectGltf(bytes).metrics.externalUris).toBe(0);
  });
});

describe('budgets and comparison', () => {
  const before = inspectGltf(json(rigged));

  it('reports only exceeded limits', () => {
    expect(checkGltfBudget(before, { triangles: 4, joints: 1 })).toEqual([{ metric: 'joints', limit: 1, actual: 2 }]);
  });

  it('rejects unknown metrics and bad limits', () => {
    expect(() => checkGltfBudget(before, { triangle: 1 } as never)).toThrow('Unknown budget metric');
    expect(() => checkGltfBudget(before, { joints: -1 })).toThrow(GltfInspectionError);
  });

  it('names what an optimisation removed', () => {
    const after = inspectGltf(json({ ...rigged, animations: [], skins: [{ joints: [2] }], extensionsUsed: ['EXT_meshopt_compression'] }));
    expect(compareGltfInspections(before, after)).toMatchObject({
      removedAnimations: ['idle'], removedJoints: ['hand'], removedMorphTargets: [],
      addedExtensions: ['EXT_meshopt_compression'], removedExtensions: ['KHR_materials_unlit'],
      deltas: { animations: -1, joints: -1, triangles: 0 },
    });
  });
});
