import os from 'node:os';
import { CONFIG_JSON_ERROR } from '#agentic/constants/atomicTokens';
import { DEFAULT_HARNESS_CONFIG_REGISTRY } from './adapters.ts';
import { isVerbosityLevel } from './jsonFileIo.ts';
import {
  isAdapterPathProtected,
  loadHarnessSetting,
  resolveAdapters,
  setHarnessSetting,
} from './operations.ts';
import type {
  EnsureVerbosityResult,
  HarnessConfigOptions,
  VerbosityLevel,
} from './types.ts';

/** Ensures target verbosity (default `'high'`) across one or all harnesses, advising user action on protected paths in agent mode. */
export const ensureHighVerbosity = (options: HarnessConfigOptions = {}): readonly EnsureVerbosityResult[] => {
  const actor = options.actor ?? 'agent';
  const homeDir = options.homeDir ?? os.homedir();
  const dryRun = Boolean(options.dryRun);
  const target: VerbosityLevel = options.targetVerbosity ?? 'high';
  const registry = options.registry ?? DEFAULT_HARNESS_CONFIG_REGISTRY;

  const targets = options.harnessId && options.harnessId !== 'all' ? [options.harnessId] : options.harnesses;
  const adapters = resolveAdapters(registry, targets);

  return adapters.map((adapter): EnsureVerbosityResult => {
    const configPath = adapter.resolveConfigPath(homeDir, adapters.length === 1 ? options.configPath : undefined);
    const isProtected = isAdapterPathProtected(adapter, configPath);

    if (actor === 'agent' && isProtected) {
      return {
        harness: adapter.descriptor.id,
        displayName: adapter.descriptor.displayName,
        configPath,
        verbosityKey: adapter.descriptor.verbosityKey,
        targetVerbosity: target,
        previousVerbosity: null,
        status: 'suggest-user',
        protected: true,
        dryRun,
        userHint: adapter.descriptor.userHint,
        actionCommand: `build-once-agentic config set --harness ${adapter.descriptor.id} --key verbosity --value ${target} --user-interactive`,
      };
    }

    const readRes = loadHarnessSetting(adapter.descriptor.id, 'verbosity', {
      ...options,
      actor,
      homeDir,
      configPath,
    });
    if (readRes.status === CONFIG_JSON_ERROR.INVALID_JSON) {
      return {
        harness: adapter.descriptor.id,
        displayName: adapter.descriptor.displayName,
        configPath,
        verbosityKey: adapter.descriptor.verbosityKey,
        targetVerbosity: target,
        previousVerbosity: null,
        status: CONFIG_JSON_ERROR.INVALID_JSON,
        protected: isProtected,
        dryRun,
        ...(readRes.error === undefined ? {} : { error: readRes.error }),
      };
    }

    const previousVerbosity = isVerbosityLevel(readRes.value) ? readRes.value : null;
    if (previousVerbosity === target) {
      return {
        harness: adapter.descriptor.id,
        displayName: adapter.descriptor.displayName,
        configPath,
        verbosityKey: adapter.descriptor.verbosityKey,
        targetVerbosity: target,
        previousVerbosity,
        status: target === 'high' ? 'already-high' : 'already-target',
        protected: isProtected,
        dryRun,
      };
    }

    setHarnessSetting(adapter.descriptor.id, 'verbosity', target, {
      ...options,
      actor,
      homeDir,
      configPath,
      dryRun,
    });
    return {
      harness: adapter.descriptor.id,
      displayName: adapter.descriptor.displayName,
      configPath,
      verbosityKey: adapter.descriptor.verbosityKey,
      targetVerbosity: target,
      previousVerbosity,
      status: 'updated',
      protected: isProtected,
      dryRun,
    };
  });
};
