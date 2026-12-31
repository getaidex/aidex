/**
 * Project contracts shared by the Studio workflows. They are plain data: the host
 * owns storage, authentication and editors.
 */
import type { CreativeArtifact } from '../creative/CreativeRecipe.js';
import { creativeCheck, creativeFields } from '../creative/CreativeRecipe.js';

export interface StyleManifest {
  readonly id: string;
  readonly version: string;
  readonly colors: { readonly accent: string; readonly ink: string; readonly paper: string };
  readonly fontFamily?: string;
}

export interface CreativeBrief {
  readonly schemaVersion: 1;
  readonly id: string;
  readonly title: string;
  /** Why the piece exists and who it is for; free notes for people and agents. */
  readonly intent?: string;
  readonly content: {
    readonly name: string;
    readonly role?: string;
    readonly organisation?: string;
    readonly contact?: readonly string[];
  };
  readonly style: StyleManifest;
}

export interface ArtifactRef {
  readonly name: string;
  readonly artifact: CreativeArtifact;
  readonly mimeType: string;
}

export interface CollectionManifest {
  readonly schemaVersion: 1;
  readonly type: 'collection';
  readonly briefId: string;
  readonly style: StyleManifest;
  readonly items: readonly ArtifactRef[];
  readonly approval: CreativeArtifact;
}

export interface DeliveryManifest {
  readonly schemaVersion: 1;
  readonly type: 'delivery';
  readonly briefId: string;
  /** `needs-attention` when any check reported a finding. Never a print-readiness claim. */
  readonly status: 'ready-for-proof' | 'needs-attention';
  readonly files: readonly ArtifactRef[];
  readonly checks: readonly { readonly name: string; readonly findings: number }[];
  readonly notChecked: readonly string[];
}

const short = (value: unknown, max = 200): value is string => typeof value === 'string' && value.trim().length > 0 && value.length <= max;
const hex = (value: unknown) => typeof value === 'string' && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value);

export function parseStyleManifest(value: unknown): StyleManifest {
  const style = creativeFields(value, ['id', 'version', 'colors', 'fontFamily']);
  const colors = creativeFields(style.colors, ['accent', 'ink', 'paper']);
  creativeCheck(short(style.id) && short(style.version) && hex(colors.accent) && hex(colors.ink) && hex(colors.paper)
    && (style.fontFamily === undefined || short(style.fontFamily, 64)), 'Invalid style manifest');
  return structuredClone(value) as StyleManifest;
}

export function parseCreativeBrief(value: unknown): CreativeBrief {
  const brief = creativeFields(value, ['schemaVersion', 'id', 'title', 'intent', 'content', 'style']);
  const content = creativeFields(brief.content, ['name', 'role', 'organisation', 'contact']);
  creativeCheck(brief.schemaVersion === 1 && short(brief.id, 96) && short(brief.title)
    && (brief.intent === undefined || short(brief.intent, 2000)) && short(content.name)
    && ['role', 'organisation'].every((key) => content[key] === undefined || short(content[key]))
    && (content.contact === undefined || (Array.isArray(content.contact) && content.contact.length <= 4
      && content.contact.every((line) => short(line)))), 'Invalid creative brief');
  parseStyleManifest(brief.style);
  return structuredClone(value) as CreativeBrief;
}
