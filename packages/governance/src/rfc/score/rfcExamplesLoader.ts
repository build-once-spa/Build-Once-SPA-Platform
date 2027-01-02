import { HTTP_METHOD } from '@build-once-spa/contracts/http';
import fs from 'node:fs';
import path from 'node:path';
import { readGovernanceEnv } from '#config/defaults/envDefaults.ts';
import { DEFAULT_GOVERNANCE_CONFIG, DEFAULT_RFC_SOURCE_CONFIG } from '#config/defaults/governanceDefaults.ts';
import type { RfcFetchLike } from '../types/score.ts';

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
    const res = await fetchImpl(url, { method: HTTP_METHOD.GET, signal: controller.signal });
    return res.ok ? await res.text() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
};

/** Loads an `examplesRef` markdown document from local candidates or remote RFC source. */
export const loadExamplesDocument = async (filePath: string, ctx: ExamplesResolutionContext): Promise<ExamplesDocumentResult> => {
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
