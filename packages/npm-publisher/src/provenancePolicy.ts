import type { NpmRegistryConfig, PackageManifestLike, ProvenanceMode } from './types.ts';

const PUBLIC_NPMJS_HOSTS = new Set(['registry.npmjs.org', 'registry.npmjs.com']);

const isPublicNpmjsRegistry = (registryUrl: string): boolean => {
  try {
    return PUBLIC_NPMJS_HOSTS.has(new URL(registryUrl).hostname.toLowerCase());
  } catch {
    return false;
  }
};

const hasOidcProvenanceEnv = (env: Readonly<Record<string, string | undefined>>): boolean =>
  Boolean(env['ACTIONS_ID_TOKEN_REQUEST_URL']?.trim() || env['NPM_ID_TOKEN']?.trim());

/** Normalizes a CLI flag, env string, or boolean into a deterministic `ProvenanceMode`. */
export const parseProvenanceMode = (input?: boolean | ProvenanceMode | string): ProvenanceMode => {
  if (input === true) return 'always';
  if (input === false) return 'never';
  if (typeof input !== 'string') return 'auto';

  const normalized = input.trim().toLowerCase();
  if (normalized === 'true' || normalized === 'always') return 'always';
  if (normalized === 'false' || normalized === 'never') return 'never';
  return 'auto';
};

/** Resolves the registry-level default provenance boolean from mode, registry host, access policy, and OIDC env. */
export const resolveRegistryProvenance = (options: {
  readonly mode: ProvenanceMode;
  readonly registryUrl: string;
  readonly access: 'public' | 'restricted';
  readonly env: Readonly<Record<string, string | undefined>>;
}): boolean => {
  if (options.mode === 'always') return true;
  if (options.mode === 'never') return false;
  return isPublicNpmjsRegistry(options.registryUrl) && options.access === 'public' && hasOidcProvenanceEnv(options.env);
};

/** Resolves effective per-package provenance honoring CLI mode, dry-run safety, and `publishConfig.provenance`. */
export const resolveEntryProvenance = (options: {
  readonly registry: NpmRegistryConfig;
  readonly manifest?: PackageManifestLike;
  readonly dryRun?: boolean;
}): boolean => {
  const mode: ProvenanceMode = options.registry.provenanceMode ?? (options.registry.provenance ? 'always' : 'never');
  const pkgOverride = options.manifest?.publishConfig?.provenance;

  if (mode === 'never') return false;
  if (mode === 'always') return pkgOverride !== false;
  if (options.dryRun) return false;
  if (pkgOverride !== undefined) return pkgOverride;
  return options.registry.provenance;
};

/** Computes the final `--provenance` CLI flag decision during `executePublishPlan`. */
export const shouldEmitProvenanceForEntry = (
  registry: NpmRegistryConfig,
  entryProvenance: boolean | undefined,
  dryRun: boolean,
): boolean => {
  const mode: ProvenanceMode = registry.provenanceMode ?? (registry.provenance ? 'always' : 'never');
  if (mode === 'never') return false;
  if (dryRun && mode === 'auto') return false;
  return entryProvenance ?? resolveEntryProvenance({ registry, dryRun });
};
