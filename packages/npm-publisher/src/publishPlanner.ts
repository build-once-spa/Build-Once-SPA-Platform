import type { BoundaryLintOptions } from './boundaryLint/types.ts';
import { PUBLISH_ACTION } from './config/publishEnums.ts';
import { discoverPublishablePackages, topologicalSortPackages } from './packageGraph.ts';
import { validatePackageForPublish } from './packageValidation.ts';
import { validateEntryAgainstPolicy } from './policy/evaluator.ts';
import { formatChannelVersion, resolvePublishPolicyProfile } from './policy/profile.ts';
import type { PublishPolicyProfileInput, ResolvedPublishPolicyProfile } from './policy/types.ts';
import { resolveEntryProvenance } from './provenancePolicy.ts';
import { checkPackageVersionExists, createRegistryConfig } from './registryConfig.ts';
import type {
  CommandRunner,
  CreateRegistryConfigOptions,
  FetchLike,
  PackageManifestLike,
  PublishPlan,
  PublishPlanEntry,
} from './types.ts';

/** Discovery, registry-override, policy-profile, and lookup inputs for building an idempotent publish plan. */
export interface BuildPublishPlanOptions extends CreateRegistryConfigOptions, Omit<PublishPolicyProfileInput, 'tag' | 'provenance'> {
  packagesDir: string;
  skipRegistryCheck?: boolean;
  dryRun?: boolean;
  fetchImpl?: FetchLike;
  authToken?: string | null;
  boundaryLint?: boolean | BoundaryLintOptions;
  runner?: CommandRunner;
  cacheDir?: string;
  policy?: ResolvedPublishPolicyProfile;
}

/** Rewrites local `file:` dependency specs in a package manifest to exact semver ranges for npm publish. */
export const rewriteFileDepsForPublish = (
  manifest: PackageManifestLike,
  knownVersions: Readonly<Record<string, string>>,
  rangePrefix: '^' | '' = '^',
): PackageManifestLike => {
  const rewriteMap = (deps?: Record<string, string>): Record<string, string> | undefined => {
    if (!deps) return undefined;

    const next: Record<string, string> = {};
    for (const [depName, spec] of Object.entries(deps)) {
      next[depName] = spec.startsWith('file:') && knownVersions[depName] ? `${rangePrefix}${knownVersions[depName]}` : spec;
    }

    return next;
  };

  const nextDependencies = rewriteMap(manifest.dependencies);
  const nextPeerDependencies = rewriteMap(manifest.peerDependencies);
  return {
    ...manifest,
    ...(nextDependencies !== undefined ? { dependencies: nextDependencies } : {}),
    ...(nextPeerDependencies !== undefined ? { peerDependencies: nextPeerDependencies } : {}),
  };
};

const hasPolicyInputs = (options: BuildPublishPlanOptions): boolean => Boolean(
  options.policy || options.profile !== undefined || options.channel !== undefined
  || options.prereleaseId !== undefined || options.forceLatestTag !== undefined || options.requireSignature !== undefined,
);

/** Discovers publishable packages, sorts them topologically, validates build outputs, and builds an idempotent `PublishPlan`. */
export const buildPublishPlan = async (options: BuildPublishPlanOptions): Promise<PublishPlan> => {
  const policy = options.policy ?? (hasPolicyInputs(options) ? resolvePublishPolicyProfile(options, options.env) : undefined);
  const registry = createRegistryConfig({
    ...options,
    ...(policy ? { tag: options.tag ?? policy.distTag, provenance: options.provenance ?? policy.provenanceMode } : {}),
  });

  const sorted = topologicalSortPackages(await discoverPublishablePackages(options.packagesDir));
  const entries: PublishPlanEntry[] = [];
  const boundaryBase = options.boundaryLint === true ? {} : options.boundaryLint || undefined;
  const boundaryOption = boundaryBase
    ? {
      workspacePackages: sorted,
      ...boundaryBase,
      ...(options.runner !== undefined && !boundaryBase.runner ? { runner: options.runner } : {}),
      ...(options.cacheDir !== undefined && !boundaryBase.cacheDir ? { cacheDir: options.cacheDir } : {}),
    }
    : undefined;

  for (const pkg of sorted) {
    const validationErrors = await validatePackageForPublish(pkg, boundaryOption ? { boundaryLint: boundaryOption } : {});
    const effectiveVersion = policy ? formatChannelVersion(pkg.version, policy) : pkg.version;
    const distTag = policy ? policy.distTag : registry.tag;
    let registryLatestVersion: string | null | undefined;
    let versionExists = false;

    if (validationErrors.length === 0 && !options.skipRegistryCheck) {
      const lookup = await checkPackageVersionExists({
        name: pkg.name,
        version: effectiveVersion,
        registry,
        ...(options.fetchImpl !== undefined ? { fetchImpl: options.fetchImpl } : {}),
        ...(options.authToken !== undefined ? { authToken: options.authToken } : {}),
      });
      versionExists = lookup.exists;
      registryLatestVersion = lookup.latestTagVersion;
    }

    const policyErrors = policy
      ? validateEntryAgainstPolicy({
        pkg, effectiveVersion, distTag, policy, dryRun: Boolean(options.dryRun),
        ...(registryLatestVersion !== undefined ? { registryLatestVersion } : {}),
      })
      : [];

    const allErrors = [...validationErrors, ...policyErrors];
    const policyFields = policy ? {
      effectiveVersion,
      distTag,
      signaturePolicy: policy.signaturePolicy,
    } : {};

    if (allErrors.length > 0) {
      entries.push({
        name: pkg.name, version: pkg.version, dir: pkg.dir, action: PUBLISH_ACTION.INVALID,
        reason: allErrors.join(' '), internalDependencies: pkg.internalDependencies, validationErrors: allErrors, ...policyFields,
      });
      continue;
    }

    if (versionExists) {
      entries.push({
        name: pkg.name, version: effectiveVersion, dir: pkg.dir, action: PUBLISH_ACTION.SKIP_EXISTING,
        reason: `${pkg.name}@${effectiveVersion} already exists on ${registry.registryUrl}`,
        internalDependencies: pkg.internalDependencies, validationErrors: [], ...policyFields,
      });
      continue;
    }

    entries.push({
      name: pkg.name, version: effectiveVersion, dir: pkg.dir, action: PUBLISH_ACTION.PUBLISH,
      reason: `Ready to publish to ${registry.registryUrl} (tag: ${distTag})`,
      internalDependencies: pkg.internalDependencies, validationErrors: [], ...policyFields,
      provenance: resolveEntryProvenance({
        registry,
        manifest: pkg.manifest,
        ...(options.dryRun ? { dryRun: true } : {}),
      }),
    });
  }

  const invalidCount = entries.filter((e) => e.action === PUBLISH_ACTION.INVALID).length;
  return Object.freeze({
    ok: invalidCount === 0,
    registry,
    ...(policy ? { policy } : {}),
    entries,
    counts: {
      total: entries.length,
      publish: entries.filter((e) => e.action === PUBLISH_ACTION.PUBLISH).length,
      skipExisting: entries.filter((e) => e.action === PUBLISH_ACTION.SKIP_EXISTING).length,
      invalid: invalidCount,
    },
  });
};
