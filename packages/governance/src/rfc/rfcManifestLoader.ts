import { HTTP_METHOD } from '@build-once-spa/contracts/http';
import fs from 'node:fs';
import path from 'node:path';
import { readGovernanceEnv } from '#config/defaults/envDefaults.ts';
import { DEFAULT_GOVERNANCE_CONFIG, DEFAULT_RFC_SOURCE_CONFIG } from '#config/defaults/governanceDefaults.ts';
import { FALLBACK_RFC_MANIFEST, parseManifestJson } from './rfcFallbackManifest.ts';
import type { RfcFetchLike, RfcManifest, RfcScoreOptions } from './types/score.ts';

export { FALLBACK_RFC_MANIFEST };

/** Loaded RFC manifest together with provenance metadata for reporting. */
export interface LoadedRfcManifest {
  readonly manifest: RfcManifest;
  readonly source: string;
  readonly sourceMode: 'local' | 'remote' | 'fallback';
}

/** Returns true when `ref` matches a mutable branch ref rather than a pinned tag/SHA. */
export const isFloatingGitRef = (
  ref: string,
  floatingRefs: readonly string[] = DEFAULT_GOVERNANCE_CONFIG.rfcScore.floatingRefs,
): boolean => {
  const lowered = ref.trim().toLowerCase();
  return floatingRefs.some((candidate) => candidate.toLowerCase() === lowered);
};

const fetchRemoteText = async (
  url: string,
  fetchImpl: RfcFetchLike,
  timeoutMs: number,
): Promise<string> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetchImpl(url, { method: HTTP_METHOD.GET, signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
};

/** Loads an executable RFC manifest from a local path, remote GitHub raw URL, or bundled fallback. */
export const loadRfcManifest = async (
  options: RfcScoreOptions,
): Promise<LoadedRfcManifest> => {
  const envFn = options.resolveEnv ?? readGovernanceEnv;
  const envSource = envFn('RFC_SOURCE');
  const explicitSource = options.rfcSource ?? envSource;
  const repo = options.rfcRepo ?? envFn('RFC_REPO') ?? DEFAULT_RFC_SOURCE_CONFIG.repo;
  const ref = options.rfcRef ?? envFn('RFC_REF') ?? DEFAULT_RFC_SOURCE_CONFIG.ref;

  const manifestPath = options.manifestPath ?? DEFAULT_RFC_SOURCE_CONFIG.manifestPath;
  const rawBaseUrl = (options.rawBaseUrl ?? DEFAULT_RFC_SOURCE_CONFIG.rawBaseUrl).replace(/\/$/, '');
  const timeoutMs = options.fetchTimeoutMs ?? DEFAULT_GOVERNANCE_CONFIG.rfcScore.fetchTimeoutMs;

  if (
    !explicitSource &&
    isFloatingGitRef(ref, options.floatingRefs) &&
    !options.warnOnly &&
    !options.allowFloatingRef
  ) {
    throw new Error(
      `Refusing floating RFC ref "${ref}" for hard-fail compliance gate (RFC-001 §10.5 FM-1). Pin an immutable tag/SHA via --ref <tag>, pass --warn-only, or opt in with --allow-floating-ref.`,
    );
  }

  if (explicitSource && !/^https?:\/\//i.test(explicitSource)) {
    const resolved = path.resolve(options.rootDir, explicitSource);
    const raw = fs.readFileSync(resolved, 'utf8');
    return { manifest: parseManifestJson(raw, resolved), source: resolved, sourceMode: 'local' };
  }

  const remoteUrl = explicitSource ?? `${rawBaseUrl}/${repo}/${ref}/${manifestPath}`;
  const fetchImpl: RfcFetchLike = options.fetchImpl ?? ((u, init) => fetch(u, init));

  try {
    const raw = await fetchRemoteText(remoteUrl, fetchImpl, timeoutMs);
    return { manifest: parseManifestJson(raw, remoteUrl), source: remoteUrl, sourceMode: 'remote' };
  } catch (err) {
    if (options.strictRemote) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new Error(`Strict remote RFC manifest fetch failed (${remoteUrl}): ${msg}`);
    }

    return {
      manifest: FALLBACK_RFC_MANIFEST,
      source: `fallback(${remoteUrl})`,
      sourceMode: 'fallback',
    };
  }
};
