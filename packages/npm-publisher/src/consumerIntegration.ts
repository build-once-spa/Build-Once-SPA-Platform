import { CONSUMER_SYNC_MODE, type ConsumerSyncMode } from './config/policyEnums.ts';
import {
  checkPackageVersionExists,
  createRegistryConfig,
  renderNpmrc,
} from './registryConfig.ts';
import type {
  ConsumerDependencySyncReport,
  CreateRegistryConfigOptions,
  FetchLike,
} from './types.ts';

/** Configuration for pinning published package versions (or local `file:` overrides) in consumer repos. */
export interface SyncConsumerDependenciesOptions extends CreateRegistryConfigOptions {
  packages: ReadonlyArray<{ name: string; version: string; localPath?: string }>;
  mode?: ConsumerSyncMode;
  verifyOnRegistry?: boolean;
  rangePrefix?: '^' | '~' | '';
  fetchImpl?: FetchLike;
  authToken?: string | null;
}

/**
 * Generates consumer `package.json` dependency pins and scoped `.npmrc` content
 * for consuming published component packages from an injected npm registry
 * (or local `file:` paths during offline workspace development).
 */
export const syncConsumerPackageDependencies = async (
  options: SyncConsumerDependenciesOptions,
): Promise<ConsumerDependencySyncReport> => {
  const registry = createRegistryConfig(options);
  const mode = options.mode ?? CONSUMER_SYNC_MODE.REGISTRY;
  const rangePrefix = options.rangePrefix ?? '^';
  const dependencies: Record<string, string> = {};
  const missingOnRegistry: string[] = [];

  for (const pkg of options.packages) {
    if (mode === CONSUMER_SYNC_MODE.LOCAL_FILE && pkg.localPath) {
      dependencies[pkg.name] = `file:${pkg.localPath}`;
      continue;
    }

    dependencies[pkg.name] = `${rangePrefix}${pkg.version}`;
    if (options.verifyOnRegistry) {
      const lookup = await checkPackageVersionExists({
        name: pkg.name,
        version: pkg.version,
        registry,
        ...(options.fetchImpl !== undefined ? { fetchImpl: options.fetchImpl } : {}),
        ...(options.authToken !== undefined ? { authToken: options.authToken } : {}),
      });
      if (!lookup.exists) {
        missingOnRegistry.push(`${pkg.name}@${pkg.version}`);
      }
    }
  }

  return Object.freeze({
    ok: missingOnRegistry.length === 0,
    registryUrl: registry.registryUrl,
    scope: registry.scope,
    npmrc: renderNpmrc(registry),
    dependencies,
    missingOnRegistry,
  });
};
