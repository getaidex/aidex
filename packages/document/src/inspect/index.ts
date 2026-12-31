/** `@aidex/document/inspect`: dependency-free, browser-safe provenance and quality checks. */
export { DocumentInspectionError, traceFields, traceQuotes, MAX_PAGES, MAX_TOTAL_TEXT } from './provenance.js';
export type { PageText, TextTrace } from './provenance.js';
export { assessDocumentQuality } from './quality.js';
export type { QualityAssessment, QualityFinding, QualityOptions, QualityPage } from './quality.js';
