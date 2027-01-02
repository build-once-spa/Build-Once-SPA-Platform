import os from 'node:os';
import { CONFIG_JSON_ERROR } from '#agentic/constants/atomicTokens';
import { DEFAULT_HARNESS_CONFIG_REGISTRY } from './adapters.ts';
import { parseDotPath, readDotPath, writeDotPath } from './jsonDotPath.ts';
import { isVerbosityLevel, readJsonConfigObject, writeJsonConfigAtomic } from './jsonFileIo.ts';
import {
  isAdapterPathProtected,
  mineHarnessSettings,
  resolveAdapters,
  resolveHarnessAdapter,
} from './mineSettings.ts';
import { assertMutableByActor } from './protectedBoundary.ts';
import type {
  HarnessConfigOptions,
  HarnessConfigReadResult,
  HarnessConfigWriteResult,
} from './types.ts';

export { isAdapterPathProtected, mineHarnessSettings, resolveAdapters };

/** Reads a single config key (resolving `'verbosity'` via the harness adapter) with fail-closed agent protection. */
export const loadHarnessSetting = (harnessId: string, key: string, options: HarnessConfigOptions = {}): HarnessConfigReadResult => {
  const actor = options.actor ?? 'agent';
  const homeDir = options.homeDir ?? os.homedir();
  const registry = options.registry ?? DEFAULT_HARNESS_CONFIG_REGISTRY;
  const adapter = resolveHarnessAdapter(registry, harnessId);

  const resolvedKey = key === 'verbosity' ? adapter.descriptor.verbosityKey : key;
  parseDotPath(resolvedKey);
  const configPath = adapter.resolveConfigPath(homeDir, options.configPath);
  const isProtected = isAdapterPathProtected(adapter, configPath);

  if (actor === 'agent' && isProtected) {
    return {
      ok: false,
      harness: adapter.descriptor.id,
      key,
      resolvedKey,
      configPath,
      protected: true,
      status: 'protected-user-action-required',
      value: undefined,
      found: false,
      userHint: adapter.descriptor.userHint,
    };
  }

  const loaded = readJsonConfigObject(configPath);
  if (loaded.status === 'missing') {
    return {
      ok: true,
      harness: adapter.descriptor.id,
      key,
      resolvedKey,
      configPath,
      protected: isProtected,
      status: 'missing',
      value: undefined,
      found: false,
    };
  }
  if (loaded.status === CONFIG_JSON_ERROR.INVALID_JSON) {
    return {
      ok: false,
      harness: adapter.descriptor.id,
      key,
      resolvedKey,
      configPath,
      protected: isProtected,
      status: CONFIG_JSON_ERROR.INVALID_JSON,
      value: undefined,
      found: false,
      error: loaded.error,
    };
  }

  const value = readDotPath(loaded.data, resolvedKey);
  return {
    ok: true,
    harness: adapter.descriptor.id,
    key,
    resolvedKey,
    configPath,
    protected: isProtected,
    status: value === undefined ? 'missing' : 'ok',
    value,
    found: value !== undefined,
  };
};

/** Writes a harness setting atomically while preserving sibling keys and blocking agent writes to protected paths. */
export const setHarnessSetting = (harnessId: string, key: string, value: unknown, options: HarnessConfigOptions = {}): HarnessConfigWriteResult => {
  const actor = options.actor ?? 'agent';
  const homeDir = options.homeDir ?? os.homedir();
  const dryRun = Boolean(options.dryRun);
  const registry = options.registry ?? DEFAULT_HARNESS_CONFIG_REGISTRY;

  const adapter = resolveHarnessAdapter(registry, harnessId);
  const resolvedKey = key === 'verbosity' ? adapter.descriptor.verbosityKey : key;
  parseDotPath(resolvedKey);

  if ((key === 'verbosity' || resolvedKey === adapter.descriptor.verbosityKey) && !isVerbosityLevel(value)) {
    throw new Error(`Invalid verbosity "${String(value)}". Expected one of: low, medium, high.`);
  }

  const configPath = adapter.resolveConfigPath(homeDir, options.configPath);
  const isProtected = isAdapterPathProtected(adapter, configPath);
  if (actor === 'agent' && isProtected) {
    return {
      ok: false,
      harness: adapter.descriptor.id,
      key,
      resolvedKey,
      configPath,
      protected: true,
      status: 'protected-user-action-required',
      dryRun,
      previousValue: undefined,
      newValue: value,
      userHint: adapter.descriptor.userHint,
    };
  }

  assertMutableByActor(configPath, actor, adapter.descriptor.protectedPaths);
  const loaded = readJsonConfigObject(configPath);
  if (loaded.status === CONFIG_JSON_ERROR.INVALID_JSON) {
    return {
      ok: false,
      harness: adapter.descriptor.id,
      key,
      resolvedKey,
      configPath,
      protected: isProtected,
      status: CONFIG_JSON_ERROR.INVALID_JSON,
      dryRun,
      previousValue: undefined,
      newValue: value,
      error: loaded.error,
    };
  }

  const base = loaded.status === 'ok' ? loaded.data : {};
  const previousValue = readDotPath(base, resolvedKey);
  const nextObj = writeDotPath(base, resolvedKey, value);
  if (!dryRun) writeJsonConfigAtomic(configPath, nextObj);

  return {
    ok: true,
    harness: adapter.descriptor.id,
    key,
    resolvedKey,
    configPath,
    protected: isProtected,
    status: dryRun ? 'dry-run' : 'updated',
    dryRun,
    previousValue,
    newValue: value,
  };
};
