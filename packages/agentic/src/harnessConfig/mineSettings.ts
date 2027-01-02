import fs from 'node:fs';
import os from 'node:os';
import { CONFIG_JSON_ERROR } from '#agentic/constants/atomicTokens';
import { DEFAULT_HARNESS_CONFIG_REGISTRY } from './adapters.ts';
import { flattenConfigKeys, readDotPath } from './jsonDotPath.ts';
import { isVerbosityLevel, readJsonConfigObject } from './jsonFileIo.ts';
import { isProtectedHarnessSettingsPath } from './protectedBoundary.ts';
import type {
  HarnessConfigAdapter,
  HarnessConfigOptions,
  HarnessConfigRegistry,
  MinedHarnessSetting,
} from './types.ts';

/** Looks up a single harness adapter by ID or throws with supported IDs. */
export const resolveHarnessAdapter = (registry: HarnessConfigRegistry, harnessId: string): HarnessConfigAdapter => {
  const adapter = registry.get(harnessId);
  if (!adapter) {
    const known = registry.list().map((item) => item.descriptor.id).join(', ');
    throw new Error(`Unknown harness "${harnessId}". Supported harnesses: ${known}.`);
  }
  return adapter;
};

/** Resolves target adapters from `registry` for a given harness list or `'all'`. */
export const resolveAdapters = (
  registry: HarnessConfigRegistry,
  harnesses?: readonly string[],
): readonly HarnessConfigAdapter[] => {
  if (!harnesses || harnesses.length === 0 || (harnesses.length === 1 && harnesses[0] === 'all')) {
    return registry.list();
  }
  return harnesses.map((id) => resolveHarnessAdapter(registry, id));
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
      return {
        harness: adapter.descriptor.id,
        displayName: adapter.descriptor.displayName,
        configPath,
        skillsDir,
        skillsPresent,
        protected: isProtected,
        status: 'missing',
        verbosity: null,
        keys: [],
      };
    }

    if (loaded.status === CONFIG_JSON_ERROR.INVALID_JSON) {
      return {
        harness: adapter.descriptor.id,
        displayName: adapter.descriptor.displayName,
        configPath,
        skillsDir,
        skillsPresent,
        protected: isProtected,
        status: CONFIG_JSON_ERROR.INVALID_JSON,
        verbosity: null,
        keys: [],
        error: loaded.error,
      };
    }

    const rawVerbosity = readDotPath(loaded.data, adapter.descriptor.verbosityKey);
    return {
      harness: adapter.descriptor.id,
      displayName: adapter.descriptor.displayName,
      configPath,
      skillsDir,
      skillsPresent,
      protected: isProtected,
      status: 'ok',
      verbosity: isVerbosityLevel(rawVerbosity) ? rawVerbosity : null,
      keys: flattenConfigKeys(loaded.data),
    };
  });
};
