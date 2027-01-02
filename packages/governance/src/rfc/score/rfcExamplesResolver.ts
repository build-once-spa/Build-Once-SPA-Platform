import type { RfcScoreOptions } from '../types/score.ts';
import { extractRuleExampleSection, parseExamplesRef } from './rfcExamplesParser.ts';
import {
  loadExamplesDocument,
  type ExamplesDocumentResult,
  type ExamplesResolutionContext,
} from './rfcExamplesLoader.ts';

export type { ExamplesDocumentResult, ExamplesResolutionContext };

/** Structured outcome of resolving a rule's `examplesRef` markdown section. */
export type ResolvedRuleExamples =
  | {
    readonly ok: true; readonly examplesRef: string; readonly source: string;
    readonly rawSection: string; readonly badSnippet?: string; readonly goodSnippet?: string;
  }
  | {
    readonly ok: false; readonly examplesRef: string;
    readonly reason: 'no-examples-ref' | 'invalid-ref' | 'missing-file' | 'missing-anchor';
    readonly message: string;
  };

/** Creates a per-run document cache shared across rule example lookups. */
export const createExamplesCache = (): Map<string, Promise<ExamplesDocumentResult>> => new Map();

/** Builds an `ExamplesResolutionContext` from `rfc-score` options and loaded manifest metadata. */
export const buildExamplesContext = (
  options: RfcScoreOptions,
  loaded: { readonly source: string; readonly sourceMode: 'local' | 'remote' | 'fallback' },
): ExamplesResolutionContext => ({
  rootDir: options.rootDir,
  manifestSource: loaded.source,
  manifestSourceMode: loaded.sourceMode,
  cache: createExamplesCache(),
  ...(options.rfcRepo === undefined ? {} : { rfcRepo: options.rfcRepo }),
  ...(options.rfcRef === undefined ? {} : { rfcRef: options.rfcRef }),
  ...(options.rawBaseUrl === undefined ? {} : { rawBaseUrl: options.rawBaseUrl }),
  ...(options.fetchTimeoutMs === undefined ? {} : { fetchTimeoutMs: options.fetchTimeoutMs }),
  ...(options.fetchImpl === undefined ? {} : { fetchImpl: options.fetchImpl }),
  ...(options.resolveEnv === undefined ? {} : { resolveEnv: options.resolveEnv }),
});

/** Resolves a rule's `examplesRef` into its extracted Bad/Good example snippets with caching. */
export const resolveRuleExamples = async (
  examplesRef: string | undefined,
  ruleId: string,
  ctx: ExamplesResolutionContext,
): Promise<ResolvedRuleExamples> => {
  if (!examplesRef || examplesRef.trim().length === 0) {
    return {
      ok: false,
      examplesRef: '',
      reason: 'no-examples-ref',
      message: `No examplesRef configured for rule "${ruleId}".`,
    };
  }

  const parsed = parseExamplesRef(examplesRef, ruleId);
  if (parsed === null) {
    return {
      ok: false,
      examplesRef,
      reason: 'invalid-ref',
      message: `Invalid examplesRef "${examplesRef}" for rule "${ruleId}".`,
    };
  }

  let pending = ctx.cache?.get(parsed.filePath);
  if (pending === undefined) {
    pending = loadExamplesDocument(parsed.filePath, ctx);
    ctx.cache?.set(parsed.filePath, pending);
  }

  const doc = await pending;
  if (doc.markdown === null) {
    return {
      ok: false,
      examplesRef,
      reason: 'missing-file',
      message: `Examples file not found for "${examplesRef}" (checked ${doc.source}).`,
    };
  }

  const extracted = extractRuleExampleSection(doc.markdown, parsed.anchor);
  if (extracted === null) {
    return {
      ok: false,
      examplesRef,
      reason: 'missing-anchor',
      message: `Example section "## ${parsed.anchor}" not found in ${doc.source}.`,
    };
  }

  return {
    ok: true,
    examplesRef,
    source: doc.source,
    rawSection: extracted.rawSection,
    ...(extracted.badSnippet === undefined ? {} : { badSnippet: extracted.badSnippet }),
    ...(extracted.goodSnippet === undefined ? {} : { goodSnippet: extracted.goodSnippet }),
  };
};
