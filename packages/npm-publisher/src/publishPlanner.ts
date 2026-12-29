import type { BoundaryLintOptions } from './boundaryLint/types.ts';
import {
  discoverPublishablePackages,
  topologicalSortPackages,
} from './packageGraph.ts';
import { validatePackageForPublish } from './packageValidation.ts';
import { resolveEntryProvenance } from './provenancePolicy.ts';
import {
  checkPackageVersionExists,
  createRegistryConfig,
} from './registryConfig.ts';
import type {
  CommandRunner,
  CreateRegistryConfigOptions,
  FetchLike,
  PackageManifestLike,
  PublishPlan,
  PublishPlanEntry,
} from './types.ts';

/** Discovery, registry-override, and lookup inputs for building an idempotent publish plan. */
export interface BuildPublishPlanOptions extends CreateRegistryConfigOptions {
  packagesDir: string;
  skipRegistryCheck?: boolean;
  dryRun?: boolean;
  fetchImpl?: FetchLike;
  authToken?: string | null;
  boundaryLint?: boolean | BoundaryLintOptions;
  runner?: CommandRunner;
  cacheDir?: string;
}

/**
 * Rewrites local `file:` dependency specs in a package manifest to exact semver
 * ranges when preparing packages for publishing to a real npm registry.
 */
export const rewriteFileDepsForPublish = (
  manifest: PackageManifestLike,
  knownVersions: Readonly<Record<string, string>>,
  rangePrefix: '^' | '' = '^',
): PackageManifestLike => {
  const rewriteMap = (
    deps?: Record<string, string>,
  ): Record<string, string> | undefined => {
    if (!deps) return undefined;
    const next: Record<string, string> = {};
    for (const [depName, spec] of Object.entries(deps)) {
      if (spec.startsWith('file:') && knownVersions[depName]) {
        next[depName] = `${rangePrefix}${knownVersions[depName]}`;
      } else {
        next[depName] = spec;
      }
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

/**
 * Discovers publishable packages, sorts them topologically, validates build outputs,
 * and checks the injected registry to produce an idempotent `PublishPlan`.
 */
export const buildPublishPlan = async (
  options: BuildPublishPlanOptions,
): Promise<PublishPlan> => {
  const registry = createRegistryConfig(options);
  const discovered = await discoverPublishablePackages(options.packagesDir);
  const sorted = topologicalSortPackages(discovered);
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
    if (validationErrors.length > 0) {
      entries.push({
        name: pkg.name,
        version: pkg.version,
        dir: pkg.dir,
        action: 'invalid',
        reason: validationErrors.join(' '),
        internalDependencies: pkg.internalDependencies,
        validationErrors,
      });
      continue;
    }

    if (!options.skipRegistryCheck) {
      const lookup = await checkPackageVersionExists({
        name: pkg.name,
        version: pkg.version,
        registry,
        ...(options.fetchImpl !== undefined ? { fetchImpl: options.fetchImpl } : {}),
        ...(options.authToken !== undefined ? { authToken: options.authToken } : {}),
      });
      if (lookup.exists) {
        entries.push({
          name: pkg.name,
          version: pkg.version,
          dir: pkg.dir,
          action: 'skip-existing',
          reason: `${pkg.name}@${pkg.version} already exists on ${registry.registryUrl}`,
          internalDependencies: pkg.internalDependencies,
          validationErrors: [],
        });
        continue;
      }
    }

    entries.push({
      name: pkg.name,
      version: pkg.version,
      dir: pkg.dir,
      action: 'publish',
      reason: `Ready to publish to ${registry.registryUrl} (tag: ${registry.tag})`,
      internalDependencies: pkg.internalDependencies,
      validationErrors: [],
      provenance: resolveEntryProvenance({ registry, manifest: pkg.manifest, ...(options.dryRun ? { dryRun: true } : {}) }),
    });
  }

  const publishCount = entries.filter((e) => e.action === 'publish').length;
  const skipExistingCount = entries.filter((e) => e.action === 'skip-existing').length;
  const invalidCount = entries.filter((e) => e.action === 'invalid').length;

  return Object.freeze({
    ok: invalidCount === 0,
    registry,
    entries,
    counts: { total: entries.length, publish: publishCount, skipExisting: skipExistingCount, invalid: invalidCount },
  });
};
