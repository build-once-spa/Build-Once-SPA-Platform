import fs from 'node:fs';
import os from 'node:os';
import { DEFAULT_HARNESS_CONFIG_REGISTRY } from './adapters.ts';
import { flattenConfigKeys, parseDotPath, readDotPath, writeDotPath } from './jsonDotPath.ts';
import { isVerbosityLevel, readJsonConfigObject, writeJsonConfigAtomic } from './jsonFileIo.ts';
import { assertMutableByActor, isProtectedHarnessSettingsPath } from './protectedBoundary.ts';
import type {
  HarnessConfigAdapter,
  HarnessConfigOptions,
  HarnessConfigReadResult,
  HarnessConfigRegistry,
  HarnessConfigWriteResult,
  MinedHarnessSetting,
} from './types.ts';

const resolveAdapter = (registry: HarnessConfigRegistry, harnessId: string): HarnessConfigAdapter => {
  const adapter = registry.get(harnessId);
  if (!adapter) {
    const known = registry.list().map((item) => item.descriptor.id).join(', ');
    throw new Error(`Unknown harness "${harnessId}". Supported harnesses: ${known}.`);
  }
  return adapter;
};

/** Resolves target adapters from `registry` for a given harness list or `'all'`. */
export const resolveAdapters = (registry: HarnessConfigRegistry, harnesses?: readonly string[]): readonly HarnessConfigAdapter[] => {
  if (!harnesses || harnesses.length === 0 || (harnesses.length === 1 && harnesses[0] === 'all')) {
    return registry.list();
  }
  return harnesses.map((id) => resolveAdapter(registry, id));
};

/** Returns true if `configPath` matches global or adapter-specific protected paths. */
export const isAdapterPathProtected = (adapter: HarnessConfigAdapter, configPath: string): boolean => {
  return adapter.isProtectedPath(configPath) || isProtectedHarnessSettingsPath(configPath, adapter.descriptor.protectedPaths);
};

/** Mines config keys, verbosity, and skills presence across registered harnesses without reading protected files in agent mode. */
export const mineHarnessSettings = (options: HarnessConfigOptions = {}): readonly MinedHarnessSetting[] => {
  const actor = options.actor ?? 'agent';
  const homeDir = options.homeDir ?? os.homedir();
  const registry = options.registry ?? DEFAULT_HARNESS_CONFIG_REGISTRY;
  const adapters = resolveAdapters(registry, options.harnesses);

  return adapters.map((adapter): MinedHarnessSetting => {
    const override = adapters.length === 1 ? options.configPath : undefined;
    const configPath = adapter.resolveConfigPath(homeDir, override);
    const skillsDir = adapter.resolveSkillsDir(homeDir);
    const skillsPresent = fs.existsSync(skillsDir);
    const isProtected = isAdapterPathProtected(adapter, configPath);

    if (actor === 'agent' && isProtected) {
      return {
        harness: adapter.descriptor.id,
        displayName: adapter.descriptor.displayName,
        configPath,
        skillsDir,
        skillsPresent,
        protected: true,
        status: 'protected-skipped',
        verbosity: null,
        keys: [],
        userHint: adapter.descriptor.userHint,
      };
    }

    const loaded = readJsonConfigObject(configPath);
    if (loaded.status === 'missing') {
      return { harness: adapter.descriptor.id, displayName: adapter.descriptor.displayName, configPath, skillsDir, skillsPresent, protected: isProtected, status: 'missing', verbosity: null, keys: [] };
    }
    if (loaded.status === 'invalid-json') {
      return { harness: adapter.descriptor.id, displayName: adapter.descriptor.displayName, configPath, skillsDir, skillsPresent, protected: isProtected, status: 'invalid-json', verbosity: null, keys: [], error: loaded.error };
    }

    const rawVerbosity = readDotPath(loaded.data, adapter.descriptor.verbosityKey);
    return { harness: adapter.descriptor.id, displayName: adapter.descriptor.displayName, configPath, skillsDir, skillsPresent, protected: isProtected, status: 'ok', verbosity: isVerbosityLevel(rawVerbosity) ? rawVerbosity : null, keys: flattenConfigKeys(loaded.data) };
  });
};

/** Reads a single config key (resolving `'verbosity'` via the harness adapter) with fail-closed agent protection. */
export const loadHarnessSetting = (harnessId: string, key: string, options: HarnessConfigOptions = {}): HarnessConfigReadResult => {
  const actor = options.actor ?? 'agent';
  const homeDir = options.homeDir ?? os.homedir();
  const registry = options.registry ?? DEFAULT_HARNESS_CONFIG_REGISTRY;
  const adapter = resolveAdapter(registry, harnessId);

  const resolvedKey = key === 'verbosity' ? adapter.descriptor.verbosityKey : key;
  parseDotPath(resolvedKey);
  const configPath = adapter.resolveConfigPath(homeDir, options.configPath);
  const isProtected = isAdapterPathProtected(adapter, configPath);

  if (actor === 'agent' && isProtected) {
    return { ok: false, harness: adapter.descriptor.id, key, resolvedKey, configPath, protected: true, status: 'protected-user-action-required', value: undefined, found: false, userHint: adapter.descriptor.userHint };
  }

  const loaded = readJsonConfigObject(configPath);
  if (loaded.status === 'missing') {
    return { ok: true, harness: adapter.descriptor.id, key, resolvedKey, configPath, protected: isProtected, status: 'missing', value: undefined, found: false };
  }
  if (loaded.status === 'invalid-json') {
    return { ok: false, harness: adapter.descriptor.id, key, resolvedKey, configPath, protected: isProtected, status: 'invalid-json', value: undefined, found: false, error: loaded.error };
  }

  const value = readDotPath(loaded.data, resolvedKey);
  return { ok: true, harness: adapter.descriptor.id, key, resolvedKey, configPath, protected: isProtected, status: value === undefined ? 'missing' : 'ok', value, found: value !== undefined };
};

/** Writes a harness setting atomically while preserving sibling keys and blocking agent writes to protected paths. */
export const setHarnessSetting = (harnessId: string, key: string, value: unknown, options: HarnessConfigOptions = {}): HarnessConfigWriteResult => {
  const actor = options.actor ?? 'agent';
  const homeDir = options.homeDir ?? os.homedir();
  const dryRun = Boolean(options.dryRun);
  const registry = options.registry ?? DEFAULT_HARNESS_CONFIG_REGISTRY;

  const adapter = resolveAdapter(registry, harnessId);
  const resolvedKey = key === 'verbosity' ? adapter.descriptor.verbosityKey : key;
  parseDotPath(resolvedKey);

  if ((key === 'verbosity' || resolvedKey === adapter.descriptor.verbosityKey) && !isVerbosityLevel(value)) {
    throw new Error(`Invalid verbosity "${String(value)}". Expected one of: low, medium, high.`);
  }

  const configPath = adapter.resolveConfigPath(homeDir, options.configPath);
  const isProtected = isAdapterPathProtected(adapter, configPath);
  if (actor === 'agent' && isProtected) {
    return { ok: false, harness: adapter.descriptor.id, key, resolvedKey, configPath, protected: true, status: 'protected-user-action-required', dryRun, previousValue: undefined, newValue: value, userHint: adapter.descriptor.userHint };
  }

  assertMutableByActor(configPath, actor, adapter.descriptor.protectedPaths);
  const loaded = readJsonConfigObject(configPath);
  if (loaded.status === 'invalid-json') {
    return { ok: false, harness: adapter.descriptor.id, key, resolvedKey, configPath, protected: isProtected, status: 'invalid-json', dryRun, previousValue: undefined, newValue: value, error: loaded.error };
  }

  const base = loaded.status === 'ok' ? loaded.data : {};
  const previousValue = readDotPath(base, resolvedKey);
  const nextObj = writeDotPath(base, resolvedKey, value);
  if (!dryRun) writeJsonConfigAtomic(configPath, nextObj);

  return { ok: true, harness: adapter.descriptor.id, key, resolvedKey, configPath, protected: isProtected, status: dryRun ? 'dry-run' : 'updated', dryRun, previousValue, newValue: value };
};
