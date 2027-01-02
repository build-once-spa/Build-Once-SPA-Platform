import { PROVENANCE_MODE, REGISTRY_ACCESS } from './config/registryEnums.ts';
import type {
  NpmRegistryConfig,
  PackageManifestLike,
  ProvenanceMode,
  RegistryAccess,
} from './types.ts';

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
  if (input === true) return PROVENANCE_MODE.ALWAYS;
  if (input === false) return PROVENANCE_MODE.NEVER;
  if (typeof input !== 'string') return PROVENANCE_MODE.AUTO;

  const normalized = input.trim().toLowerCase();
  if (normalized === 'true' || normalized === PROVENANCE_MODE.ALWAYS) return PROVENANCE_MODE.ALWAYS;
  if (normalized === 'false' || normalized === PROVENANCE_MODE.NEVER) return PROVENANCE_MODE.NEVER;
  return PROVENANCE_MODE.AUTO;
};

/** Resolves the registry-level default provenance boolean from mode, registry host, access policy, and OIDC env. */
export const resolveRegistryProvenance = (options: {
  readonly mode: ProvenanceMode;
  readonly registryUrl: string;
  readonly access: RegistryAccess;
  readonly env: Readonly<Record<string, string | undefined>>;
}): boolean => {
  if (options.mode === PROVENANCE_MODE.ALWAYS) return true;
  if (options.mode === PROVENANCE_MODE.NEVER) return false;
  return isPublicNpmjsRegistry(options.registryUrl) && options.access === REGISTRY_ACCESS.PUBLIC && hasOidcProvenanceEnv(options.env);
};

/** Resolves effective per-package provenance honoring CLI mode, dry-run safety, and `publishConfig.provenance`. */
export const resolveEntryProvenance = (options: {
  readonly registry: NpmRegistryConfig;
  readonly manifest?: PackageManifestLike;
  readonly dryRun?: boolean;
}): boolean => {
  const mode: ProvenanceMode = options.registry.provenanceMode ?? (options.registry.provenance ? PROVENANCE_MODE.ALWAYS : PROVENANCE_MODE.NEVER);
  const pkgOverride = options.manifest?.publishConfig?.provenance;

  if (mode === PROVENANCE_MODE.NEVER) return false;
  if (mode === PROVENANCE_MODE.ALWAYS) return pkgOverride !== false;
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
  const mode: ProvenanceMode = registry.provenanceMode ?? (registry.provenance ? PROVENANCE_MODE.ALWAYS : PROVENANCE_MODE.NEVER);
  if (mode === PROVENANCE_MODE.NEVER) return false;
  if (dryRun && mode === PROVENANCE_MODE.AUTO) return false;
  return entryProvenance ?? resolveEntryProvenance({ registry, dryRun });
};
