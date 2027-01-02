import {
  DEFAULT_AUTH_TOKEN_ENV,
  DEFAULT_NPM_REGISTRY_URL,
  DEFAULT_PUBLISH_TAG,
  resolvePublisherProcessEnv,
} from './config/defaults.ts';
import { REGISTRY_ACCESS } from './config/registryEnums.ts';
import { parseProvenanceMode, resolveRegistryProvenance } from './provenancePolicy.ts';
import type {
  CreateRegistryConfigOptions,
  FetchLike,
  NpmRegistryConfig,
} from './types.ts';

export { DEFAULT_NPM_REGISTRY_URL };

export const normalizeRegistryUrl = (rawUrl?: string): string => {
  const trimmed = String(rawUrl || DEFAULT_NPM_REGISTRY_URL).trim();
  const parsed = new URL(trimmed);
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new TypeError(`Unsupported npm registry protocol: ${parsed.protocol}`);
  }
  const normalizedPath = parsed.pathname.endsWith('/')
    ? parsed.pathname
    : `${parsed.pathname}/`;
  return `${parsed.origin}${normalizedPath}`;
};

export const normalizeScope = (scope?: string | null): string | null => {
  if (!scope) return null;
  const trimmed = String(scope).trim();
  if (!trimmed) return null;
  return trimmed.startsWith('@') ? trimmed : `@${trimmed}`;
};

/**
 * Builds an immutable registry configuration accepting explicit overrides or
 * environment variables (`NPM_REGISTRY_URL`, `NPM_PUBLISH_SCOPE`, `NPM_PUBLISH_TAG`).
 */
export const createRegistryConfig = (
  options: CreateRegistryConfigOptions = {},
): NpmRegistryConfig => {
  const env = options.env ?? resolvePublisherProcessEnv();
  const registryUrl = normalizeRegistryUrl(
    options.registryUrl || env['NPM_REGISTRY_URL'] || DEFAULT_NPM_REGISTRY_URL,
  );
  const scope = normalizeScope(
    options.scope !== undefined ? options.scope : env['NPM_PUBLISH_SCOPE'] ?? null,
  );

  const authTokenEnv = String(options.authTokenEnv || DEFAULT_AUTH_TOKEN_ENV).trim() || DEFAULT_AUTH_TOKEN_ENV;
  const access = options.access === REGISTRY_ACCESS.RESTRICTED ? REGISTRY_ACCESS.RESTRICTED : REGISTRY_ACCESS.PUBLIC;
  const tag = String(options.tag || env['NPM_PUBLISH_TAG'] || DEFAULT_PUBLISH_TAG).trim() || DEFAULT_PUBLISH_TAG;

  const provenanceMode = parseProvenanceMode(
    options.provenance !== undefined ? options.provenance : env['NPM_PUBLISH_PROVENANCE'],
  );
  const provenance = resolveRegistryProvenance({
    mode: provenanceMode,
    registryUrl,
    access,
    env,
  });

  return Object.freeze({
    registryUrl,
    scope,
    authTokenEnv,
    access,
    tag,
    provenance,
    provenanceMode,
  });
};

/**
 * Renders an `.npmrc` file referencing an injectable registry URL and
 * an environment-variable auth token placeholder (never writing raw secrets).
 */
export const renderNpmrc = (config: NpmRegistryConfig): string => {
  const parsed = new URL(config.registryUrl);
  const hostAndPath = `//${parsed.host}${parsed.pathname}`;
  const lines: string[] = [];

  if (config.scope) {
    lines.push(`${config.scope}:registry=${config.registryUrl}`);
  } else {
    lines.push(`registry=${config.registryUrl}`);
  }
  lines.push(`${hostAndPath}:_authToken=\${${config.authTokenEnv}}`);
  lines.push('always-auth=true');

  return `${lines.join('\n')}\n`;
};

/**
 * Queries an injected npm registry for whether `name@version` already exists
 * so repeated CI runs skip already-published versions idempotently.
 */
export const checkPackageVersionExists = async (options: {
  name: string;
  version: string;
  registry: NpmRegistryConfig;
  fetchImpl?: FetchLike;
  authToken?: string | null;
}): Promise<{ exists: boolean; status: number; latestTagVersion?: string | null }> => {
  const { name, version, registry, authToken } = options;
  const fetchFn: FetchLike =
    options.fetchImpl ?? ((u, init) => globalThis.fetch(u, init));
  const encodedName = encodeURIComponent(name).replace('%2F', '%2f');
  const url = `${registry.registryUrl}${encodedName}`;
  const headers: Record<string, string> = {
    accept: 'application/vnd.npm.install-v1+json, application/json',
  };
  if (authToken) {
    headers['authorization'] = `Bearer ${authToken}`;
  }

  const res = await fetchFn(url, { headers });
  if (res.status === 404) {
    return { exists: false, status: 404 };
  }
  if (!res.ok) {
    throw new Error(
      `Registry lookup failed for ${name} at ${url}: HTTP ${res.status}`,
    );
  }

  const body: unknown = await res.json();
  const versions =
    typeof body === 'object' && body !== null && 'versions' in body
      ? body.versions
      : undefined;

  const distTags =
    typeof body === 'object' && body !== null && 'dist-tags' in body
      ? body['dist-tags']
      : undefined;
  const rawLatest =
    typeof distTags === 'object' && distTags !== null && 'latest' in distTags
      ? distTags.latest
      : undefined;

  const latestTagVersion = typeof rawLatest === 'string' && rawLatest.trim() ? rawLatest.trim() : null;
  const exists = Boolean(
    typeof versions === 'object' && versions !== null && version in versions,
  );
  return { exists, status: res.status, ...(latestTagVersion ? { latestTagVersion } : {}) };
};
