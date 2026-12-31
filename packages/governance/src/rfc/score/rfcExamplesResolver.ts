import fs from 'node:fs';
import path from 'node:path';
import { readGovernanceEnv } from '#config/defaults/envDefaults.ts';
import { DEFAULT_GOVERNANCE_CONFIG, DEFAULT_RFC_SOURCE_CONFIG } from '#config/defaults/governanceDefaults.ts';
import type { RfcFetchLike, RfcScoreOptions } from '../types/score.ts';
import { extractRuleExampleSection, parseExamplesRef } from './rfcExamplesParser.ts';

/** Cached document read result (`markdown` null when missing/unreachable). */
export interface ExamplesDocumentResult {
  readonly source: string;
  readonly markdown: string | null;
}

/** Resolution context for locating local or remote `examplesRef` markdown files. */
export interface ExamplesResolutionContext {
  readonly rootDir: string;
  readonly manifestSource?: string;
  readonly manifestSourceMode?: 'local' | 'remote' | 'fallback';
  readonly rfcRepo?: string;
  readonly rfcRef?: string;
  readonly rawBaseUrl?: string;
  readonly fetchTimeoutMs?: number;
  readonly fetchImpl?: RfcFetchLike;
  readonly resolveEnv?: (key: string) => string | undefined;
  readonly cache?: Map<string, Promise<ExamplesDocumentResult>>;
}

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

const buildLocalCandidates = (ctx: ExamplesResolutionContext, filePath: string): readonly string[] => {
  const candidates: string[] = [];
  if (ctx.manifestSource && !/^https?:\/\//i.test(ctx.manifestSource) && !ctx.manifestSource.startsWith('fallback(')) {
    const manifestDir = path.dirname(ctx.manifestSource);
    candidates.push(path.resolve(manifestDir, filePath), path.resolve(path.dirname(manifestDir), filePath));
  }

  candidates.push(path.resolve(ctx.rootDir, filePath));
  return [...new Set(candidates)];
};

const fetchDocumentText = async (url: string, fetchImpl: RfcFetchLike, timeoutMs: number): Promise<string | null> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, { method: 'GET', signal: controller.signal });
    return res.ok ? await res.text() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
};

const loadExamplesDocument = async (filePath: string, ctx: ExamplesResolutionContext): Promise<ExamplesDocumentResult> => {
  for (const candidate of buildLocalCandidates(ctx, filePath)) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return { source: candidate, markdown: fs.readFileSync(candidate, 'utf8') };
    }
  }

  if (ctx.manifestSourceMode !== 'remote' && ctx.fetchImpl === undefined) {
    return { source: path.resolve(ctx.rootDir, filePath), markdown: null };
  }

  const envFn = ctx.resolveEnv ?? readGovernanceEnv;
  const repo = ctx.rfcRepo ?? envFn('RFC_REPO') ?? DEFAULT_RFC_SOURCE_CONFIG.repo;
  const ref = ctx.rfcRef ?? envFn('RFC_REF') ?? DEFAULT_RFC_SOURCE_CONFIG.ref;
  const rawBaseUrl = (ctx.rawBaseUrl ?? DEFAULT_RFC_SOURCE_CONFIG.rawBaseUrl).replace(/\/$/, '');

  const timeoutMs = ctx.fetchTimeoutMs ?? DEFAULT_GOVERNANCE_CONFIG.rfcScore.fetchTimeoutMs;
  const url = `${rawBaseUrl}/${repo}/${ref}/${filePath}`;
  const fetchImpl: RfcFetchLike = ctx.fetchImpl ?? ((u, init) => fetch(u, init));
  return { source: url, markdown: await fetchDocumentText(url, fetchImpl, timeoutMs) };
};

/** Resolves a rule's `examplesRef` into its extracted Bad/Good example snippets with caching. */
export const resolveRuleExamples = async (
  examplesRef: string | undefined,
  ruleId: string,
  ctx: ExamplesResolutionContext,
): Promise<ResolvedRuleExamples> => {
  if (!examplesRef || examplesRef.trim().length === 0) {
    return { ok: false, examplesRef: '', reason: 'no-examples-ref', message: `No examplesRef configured for rule "${ruleId}".` };
  }

  const parsed = parseExamplesRef(examplesRef, ruleId);
  if (parsed === null) {
    return { ok: false, examplesRef, reason: 'invalid-ref', message: `Invalid examplesRef "${examplesRef}" for rule "${ruleId}".` };
  }

  let pending = ctx.cache?.get(parsed.filePath);
  if (pending === undefined) {
    pending = loadExamplesDocument(parsed.filePath, ctx);
    ctx.cache?.set(parsed.filePath, pending);
  }

  const doc = await pending;
  if (doc.markdown === null) {
    return { ok: false, examplesRef, reason: 'missing-file', message: `Examples file not found for "${examplesRef}" (checked ${doc.source}).` };
  }

  const extracted = extractRuleExampleSection(doc.markdown, parsed.anchor);
  if (extracted === null) {
    return { ok: false, examplesRef, reason: 'missing-anchor', message: `Example section "## ${parsed.anchor}" not found in ${doc.source}.` };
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
