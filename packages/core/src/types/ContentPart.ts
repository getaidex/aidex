/** A reference to bytes: either inline base64 data or a URL the provider fetches. */
export type ContentSource =
  | { readonly kind: 'inline'; readonly data: string }
  | { readonly kind: 'url'; readonly url: string };

/**
 * One unit of provider-neutral prompt content. `Prompt.content` accepts a
 * plain string (unchanged from 1.0.1) or an array of these — the array form
 * is how multimodal/tool content is expressed. Provider adapters translate
 * each part into their own vendor-native request shape.
 */
export type ContentPart =
  | { readonly type: 'text'; readonly text: string }
  | { readonly type: 'image'; readonly source: ContentSource; readonly mimeType: string }
  | {
      readonly type: 'file';
      readonly source: ContentSource;
      readonly mimeType: string;
      readonly filename?: string;
    }
  | { readonly type: 'audio'; readonly source: ContentSource; readonly mimeType: string }
  | { readonly type: 'video'; readonly source: ContentSource; readonly mimeType: string }
  | { readonly type: 'tool_use'; readonly id: string; readonly name: string; readonly input: unknown }
  | {
      readonly type: 'tool_result';
      readonly toolUseId: string;
      readonly content: string | readonly ContentPart[];
      readonly isError?: boolean;
    };
