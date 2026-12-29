import { resolveStaticAssetUrl } from './assetUrl.ts';

/** Default relative manifest path stamped at release composition/deployment time. */
export const DEFAULT_VERSION_MANIFEST_PATH = 'version.json';

/** Default placeholder text shown in SPA surfaces before `version.json` resolves. */
export const DEFAULT_VERSION_LOADING_LABEL = 'loading version.json...';

const DEFAULT_FETCH_TIMEOUT_MS = 4000;

/** Provenance metadata fields stamped into `version.json`. */
export interface VersionManifest {
  readonly commitSha?: string;
  readonly releaseId?: string;
  readonly builtAt?: string;
  readonly ref?: string;
  readonly appName?: string;
}

/** Options controlling `fetchVersionManifest` URL resolution, network client, and timeout. */
export interface FetchVersionManifestOptions {
  readonly basePath?: string;
  readonly url?: string;
  readonly fetchFn?: typeof fetch;
  readonly timeoutMs?: number;
}

const readOptionalString = (record: object, key: string): string | undefined => {
  const val: unknown = Reflect.get(record, key);
  return typeof val === 'string' && val.length > 0 ? val : undefined;
};

const parseVersionManifest = (raw: unknown): VersionManifest | null => {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;

  const commitSha = readOptionalString(raw, 'commitSha');
  const releaseId = readOptionalString(raw, 'releaseId');
  const builtAt = readOptionalString(raw, 'builtAt');
  const ref = readOptionalString(raw, 'ref');
  const appName = readOptionalString(raw, 'appName');

  return {
    ...(commitSha !== undefined ? { commitSha } : {}),
    ...(releaseId !== undefined ? { releaseId } : {}),
    ...(builtAt !== undefined ? { builtAt } : {}),
    ...(ref !== undefined ? { ref } : {}),
    ...(appName !== undefined ? { appName } : {}),
  };
};

/**
 * Fetches and validates the build provenance `version.json` manifest cleanly with fail-soft null fallback.
 */
export const fetchVersionManifest = async (
  options: FetchVersionManifestOptions = {},
): Promise<VersionManifest | null> => {
  const fetchImpl = options.fetchFn ?? (typeof globalThis.fetch === 'function' ? globalThis.fetch.bind(globalThis) : undefined);
  if (!fetchImpl) return null;

  const resolvedUrl = options.url ?? resolveStaticAssetUrl(
    DEFAULT_VERSION_MANIFEST_PATH,
    options.basePath !== undefined ? { basePath: options.basePath } : {},
  );
  const timeoutMs = options.timeoutMs ?? DEFAULT_FETCH_TIMEOUT_MS;
  const hasTimeout = typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function';

  try {
    const response = await fetchImpl(
      resolvedUrl,
      hasTimeout && Number.isFinite(timeoutMs) && timeoutMs > 0 ? { signal: AbortSignal.timeout(timeoutMs) } : undefined,
    );
    if (!response.ok) return null;

    const payload: unknown = await response.json();
    return parseVersionManifest(payload);
  } catch (err: unknown) {
    // Fail-soft provenance read so offline or air-gapped SPA bundles keep booting cleanly.
    void err;
    return null;
  }
};

/** Formats a compact 8-char SHA + release/ref badge string from a resolved `VersionManifest`. */
export const formatVersionSummary = (
  manifest: VersionManifest | null,
  fallback = 'unavailable',
  defaultReleaseLabel = 'stamped',
): string => {
  if (!manifest) return fallback;

  const sha = (manifest.commitSha ?? '').slice(0, 8);
  const tag = manifest.releaseId || manifest.ref || defaultReleaseLabel;
  return `${sha} (${tag})`;
};
