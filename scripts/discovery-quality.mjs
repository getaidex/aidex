// Search terms retrieve candidates. Only descriptions/topics that describe an operation determine relevance.
export const discoveryQueries = [
  ['creative-engineering', 'procedural asset generation'],
  ['web-3d', 'webgl scene rendering'],
  ['character-engineering', 'character rigging'],
  ['motion-engineering', 'animation retargeting'],
  ['video-engineering', 'video composition'],
  ['design-intelligence', 'design review'],
  ['document-engineering', 'document layout analysis'],
  ['ai-infrastructure', 'model context protocol', '"servers and clients"'],
  ['localization-accessibility', 'accessibility testing'],
  ['asset-engineering', 'gltf validation'],
];

const rules = [
  ['creative-engineering', 'procedural assets', /\b(?:procedural (?:asset|terrain|geometry|mesh) generation|parametric (?:modeling|modelling|cad)|generat\w+ procedural (?:assets|terrain|meshes))\b/, []],
  ['web-3d', 'browser 3D rendering', /\b(?:browser[- ]based 3d (?:renderer|engine|viewer)|web(?:gl|gpu) (?:scene|renderer|rendering)|3d (?:engine|renderer) for (?:the )?(?:web|browser))\b/, [['three-js', 'existing capability coverage'], ['babylon-js', 'direct functional alternative'], ['react-three-fiber', 'adjacent capability']]],
  ['character-engineering', 'character rigging', /\b(?:character rigging|skeletal (?:rigging|skinning)|rig humanoid characters|avatar rigging)\b/, [['blender-5-2-1-with-rigify', 'existing capability coverage']]],
  ['motion-engineering', 'animation retargeting', /\b(?:motion retargeting|animation retargeting|motion capture processing|skeletal animation retargeting)\b/, []],
  ['video-engineering', 'video composition', /\b(?:video composition (?:engine|tool|library|pipeline)|video (?:transcoding|encoding)|scriptable video editing|caption synchronization)\b/, [['ffmpeg-and-ffprobe', 'complementary capability']]],
  ['design-intelligence', 'design review', /\b(?:design review|ux review|design system audit|visual regression testing|review and polish (?:storefront|app|ui))\b/, [['reference-driven-visual-qa', 'existing capability coverage']]],
  ['document-engineering', 'document layout or conversion', /\b(?:document layout analysis|pdf (?:parsing|rendering|preflight|conversion)|document-to-print|ocr pipeline|extract\w* (?:text|tables) from (?:pdf|documents))\b/, []],
  ['ai-infrastructure', 'reusable MCP client/server infrastructure', /\b(?:mcp|model context protocol) (?:servers and clients|clients and servers|(?:client|server) sdk|operations|schema pruner|reference servers)|\b(?:toolkit for building|sdk for)\b.{0,90}\b(?:mcp|model context protocol)\b.{0,30}\b(?:servers and clients|clients and servers)\b|\b(?:running and managing|orchestrating)\s+(?:mcp|model context protocol) servers\b|\b(?:mcp|model context protocol)\b.{0,45}\b(?:toolkit for building|policy enforcement|gateway for ai agents|server orchestration)\b/, []],
  ['localization-accessibility', 'localization or accessibility diagnostics', /\b(?:trace where a localized|accessibility (?:testing|audit|diagnostics)|screen reader (?:testing|audit)|localization (?:testing|qa|diagnostics))\b/, []],
  ['asset-engineering', 'glTF structural validation', /\b(?:gltf|glb) (?:structural )?(?:validator|validation|conformance check)\b|\bvalidat\w* (?:the )?(?:gltf|glb) (?:assets|files)\b/, [['khronos-gltf-validator', 'direct functional alternative'], ['gltf-transform', 'complementary capability']]],
];

const irrelevantScopes = [
  [/\b(?:lab[- ]solution|course exercise|tutorial exercise|final project for my studies)\b/, 'Coursework or training material, with no reusable engineering operation evidenced.'],
  [/\b(?:news bulletin|podcast episodes|rss feed and episodes|blog is my logbook)\b/, 'Editorial content, with no reusable engineering operation evidenced.'],
  [/\b(?:distributed social network|auto[- ]unfollow)\b/, 'End-user social workflow; accessibility or distribution mechanisms are incidental.'],
  [/\b(?:reselling account|marketplaces?|crossposting|trading data|hospitality|bookkeeping|accounting|nextdns api|contentful management api)\b/, 'Application or service-specific integration outside the scoped engineering workflows.'],
  [/\b(?:medical image viewer|medical imaging|tumor and organ segmentation)\b/, 'Clinical viewer; metadata does not establish a reusable Aidex browser rendering component.'],
];
const restricted = (entry) => ['rejected', 'quarantined'].includes(entry.disposition);
const reviewed = (state) => ['accepted', 'deferred', 'rejected'].includes(state);
const order = { relevant: 0, 'needs-evidence': 1, irrelevant: 2, 'previously-reviewed': 3, 'historically-restricted': 4 };

export function assessQuality(item, library, state, asOf) {
  const exact = library.filter((resource) => resource.source && resource.source === item.url);
  const result = (disposition, reason, domains = [], comparison = [], priority = []) =>
    ({ disposition, reason, domains, comparison, priority });
  const identity = exact.find(restricted);
  if (identity) return result('historically-restricted', `Exact catalog source is ${identity.disposition}.`, [],
    [{ id: identity.id, relation: 'applicable historical restriction' }]);
  if (reviewed(state) || exact.length) return result('previously-reviewed', reviewed(state)
    ? `Maintainer decision is ${state}.` : 'Exact source is already in the reviewed catalog.', [],
  exact.map(({ id }) => ({ id, relation: 'existing capability coverage' })));
  if (item.archived || item.disabled) return result('irrelevant', 'Repository is archived or disabled.');

  const description = (item.description ?? '').toLowerCase();
  const topics = (item.topics ?? []).join(' ').replaceAll('-', ' ').toLowerCase();
  const text = description + ' ' + topics;
  const match = rules.find((rule) => rule[2].test(description));
  const topicMatch = rules.find((rule) => rule[2].test(topics));
  const exclusion = irrelevantScopes.find(([pattern]) => pattern.test((item.name ?? '').toLowerCase() + ' ' + text));
  if (!match && exclusion) return result('irrelevant', exclusion[1]);
  const adjacent = /\b(?:3d rendering (?:engine|library|framework)|(?:2d & )?3d rendering engine|individual asset certificate|asset certification (?:platform|system)|ai (?:translate|translation)|(?:mcp|model context protocol).{0,70}(?:github information|debugging sessions|qa ecosystem|go developers))\b/.test(text);
  if (!match && !topicMatch && !adjacent) {
    return result(item.description ? 'irrelevant' : 'needs-evidence', item.description
      ? 'Metadata does not describe a reusable operation in a discovery capability family.'
      : 'Description missing; name or query alone cannot establish a capability.');
  }
  if (!match) return result('needs-evidence', topicMatch
    ? `Topics suggest ${topicMatch[1]}; description does not establish the operation.`
    : 'Adjacent operation is described; portability or fit needs evidence.', topicMatch ? [topicMatch[0]] : []);
  const [family, operation, , matches] = match;
  const comparison = matches.flatMap(([id, relation]) => library.some((resource) => resource.id === id && !restricted(resource))
    ? [{ id, relation }] : []);
  const pushed = Date.parse(item.pushedAt);
  const age = Date.parse(asOf) - pushed;
  const recent = Number.isFinite(age) && age >= 0 && age <= 180 * 86400000;
  const sdkReview = family === 'ai-infrastructure' && !/\b(?:toolkit|sdk|schema pruner|gateway|orchestration|policy enforcement|reference servers|running and managing)\b/.test(description);
  if (sdkReview) return result('needs-evidence', 'Reusable MCP operations are described; adapter scope and safeguards need evidence.', [family], comparison);
  const priority = [
    `Specific operation: ${operation}`,
    comparison.length ? 'Related catalog coverage exists' : 'Potential gap; no meaningful reviewed match',
    recent ? 'Push within 180 days' : 'Recent maintenance not established',
    item.licenseSpdx ? `License declared: ${item.licenseSpdx}; rights unverified` : 'License unknown',
    item.fork ? 'Fork; upstream relationship needs review' : 'No fork penalty',
  ];
  return { ...result('relevant', `Description identifies ${operation}.`, [family], comparison, priority),
    signals: [Number(!comparison.length), Number(recent), Number(!!item.licenseSpdx), Number(!item.fork)] };
}

export function compareQuality(a, b) {
  const status = order[a.quality.disposition] - order[b.quality.disposition];
  if (status) return status;
  for (const [index, signal] of (a.quality.signals ?? []).entries()) {
    const difference = (b.quality.signals?.[index] ?? 0) - signal;
    if (difference) return difference;
  }
  return a.url < b.url ? -1 : Number(a.url > b.url);
}
