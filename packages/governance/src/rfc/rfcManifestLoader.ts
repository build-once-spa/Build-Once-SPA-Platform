import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_GOVERNANCE_CONFIG } from '../config/defaults.ts';
import {
  DEFAULT_RFC_SOURCE_CONFIG,
  type RfcFetchLike,
  type RfcManifest,
  type RfcScoreOptions,
} from './rfcScoreTypes.ts';

/** Bundled offline fallback manifest preserving core RFC-001/003 guardrails during remote outages (FM-4). */
export const FALLBACK_RFC_MANIFEST: RfcManifest = {
  schemaVersion: '1.0',
  version: DEFAULT_RFC_SOURCE_CONFIG.ref,
  name: 'Bundled Fallback RFC Manifest',
  defaultThresholds: { failUnder: 85, warnUnder: 95, failOnMust: true },
  rules: [
    {
      id: 'RFC-001-TS-NO-ANY',
      rfc: 'RFC-001',
      section: '§10.4',
      title: 'Forbid explicit TypeScript any keyword',
      docUrl: 'https://github.com/bbcawodu/engineering-rfcs/blob/v2.6/rfcs/rfc-001/04-testing-and-merge-gates.md',
      tier: 'MUST',
      weight: 15,
      appliesTo: ['**/*.ts'],
      exclude: ['**/*.d.ts', '**/__tests__/**', 'tests/**'],
      engine: 'ast',
      astRule: 'no-any',
      why: 'Explicit `any` disables TypeScript boundary checks.',
      fixSuggestion: 'Replace `any` with `unknown` plus a type guard or explicit interface.',
    },
    {
      id: 'RFC-001-NO-EMPTY-CATCH',
      rfc: 'RFC-001',
      section: '§10.4',
      title: 'Forbid silent uncommented empty catch blocks',
      docUrl: 'https://github.com/bbcawodu/engineering-rfcs/blob/v2.6/rfcs/rfc-001/04-testing-and-merge-gates.md',
      tier: 'MUST',
      weight: 10,
      appliesTo: ['**/*.ts'],
      exclude: ['**/*.d.ts', '**/__tests__/**', 'tests/**'],
      engine: 'ast',
      astRule: 'no-empty-catch',
      why: 'Empty catches silently hide runtime failures.',
      fixSuggestion: 'Log at warn/error, rethrow, or add a concise comment explaining why ignoring is safe.',
    },
    {
      id: 'RFC-003-NO-WILDCARD-IAM',
      rfc: 'RFC-003',
      section: '§3.1',
      title: 'Forbid wildcard IAM actions or resources in AWS CDK stacks',
      docUrl: 'https://github.com/bbcawodu/engineering-rfcs/blob/v2.6/rfcs/rfc-003/README.md',
      tier: 'MUST',
      weight: 15,
      appliesTo: ['infra/**/*.ts', 'packages/cdk-*/**/*.ts'],
      exclude: ['**/*.d.ts', '**/__tests__/**', 'tests/**'],
      engine: 'pattern',
      pattern: "(?:actions|resources)\\s*:\\s*\\[\\s*['\"](?:\\*|[a-z0-9-]+:\\*)['\"]\\s*\\]",
      why: 'Wildcard IAM statements violate least privilege.',
      fixSuggestion: 'Enumerate exact IAM actions and scoped resource ARNs.',
    },
  ],
};

/** Loaded RFC manifest together with provenance metadata for reporting. */
export interface LoadedRfcManifest {
  readonly manifest: RfcManifest;
  readonly source: string;
  readonly sourceMode: 'local' | 'remote' | 'fallback';
}

export function isFloatingGitRef(
  ref: string,
  floatingRefs: readonly string[] = DEFAULT_GOVERNANCE_CONFIG.rfcScore.floatingRefs,
): boolean {
  const lowered = ref.trim().toLowerCase();
  return floatingRefs.some((candidate) => candidate.toLowerCase() === lowered);
}

function parseManifestJson(raw: string, sourceLabel: string): RfcManifest {
  const parsed = JSON.parse(raw) as Partial<RfcManifest>;
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.rules)) {
    throw new Error(`Invalid RFC manifest at ${sourceLabel}: missing rules[] array.`);
  }
  if (parsed.ruleAliases !== undefined && !Array.isArray(parsed.ruleAliases)) {
    throw new Error(`Invalid RFC manifest at ${sourceLabel}: ruleAliases must be an array when present.`);
  }

  return {
    schemaVersion: String(parsed.schemaVersion ?? '1.0'),
    version: String(parsed.version ?? 'unknown'),
    name: String(parsed.name ?? 'Custom RFC Manifest'),
    description: parsed.description,
    homepage: parsed.homepage,
    defaultThresholds: {
      failUnder: Number(parsed.defaultThresholds?.failUnder ?? 85),
      warnUnder: Number(parsed.defaultThresholds?.warnUnder ?? 95),
      failOnMust: Boolean(parsed.defaultThresholds?.failOnMust ?? true),
    },
    rules: parsed.rules,
    ...(parsed.ruleAliases ? { ruleAliases: parsed.ruleAliases } : {}),
  };
}

async function fetchRemoteText(
  url: string,
  fetchImpl: RfcFetchLike,
  timeoutMs: number,
): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetchImpl(url, { method: 'GET', signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

export async function loadRfcManifest(
  options: RfcScoreOptions,
): Promise<LoadedRfcManifest> {
  const envSource = process.env['RFC_SOURCE'];
  const explicitSource = options.rfcSource ?? envSource;
  const repo = options.rfcRepo ?? process.env['RFC_REPO'] ?? DEFAULT_RFC_SOURCE_CONFIG.repo;
  const ref = options.rfcRef ?? process.env['RFC_REF'] ?? DEFAULT_RFC_SOURCE_CONFIG.ref;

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
}
