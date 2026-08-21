import type { PromptTemplate } from '@aidex/prompts';

export const DOCUMENT_OCR_PROMPT_ID = 'document.ocr';

/**
 * languageInstruction is always supplied by DocumentOcrStrategy before
 * rendering — empty string when the caller didn't specify a language,
 * mirroring documentSummarizePrompt's maxLength fallback-phrase convention.
 * There is no `document` placeholder here: unlike every other prompt in
 * this package, OCR has no text to interpolate — the document image/file
 * itself is the input, carried as a ContentPart alongside this instruction.
 */
export const DOCUMENT_OCR_PROMPT: PromptTemplate = {
  id: DOCUMENT_OCR_PROMPT_ID,
  version: '1.0.0',
  variables: ['languageInstruction'],
  template:
    'Extract all text from this document exactly as it appears, preserving reading order ' +
    'and line breaks.{{languageInstruction}} Respond with only the extracted text — no ' +
    'commentary, no markdown formatting, no page headers or footers you invent.',
};
