import path from 'node:path';
import { DEFAULT_HARNESS_CONFIG_REGISTRY } from '#agentic/harnessConfig/adapters';
import { ensureHighVerbosity } from '#agentic/harnessConfig/ensureVerbosity';
import { isVerbosityLevel } from '#agentic/harnessConfig/jsonFileIo';
import { loadHarnessSetting, mineHarnessSettings, setHarnessSetting } from '#agentic/harnessConfig/operations';
import type { EnsureVerbosityResult, HarnessConfigActor, HarnessConfigOptions, MinedHarnessSetting } from '#agentic/harnessConfig/types';
import type { AgenticCliEvent, AgenticCliFlags, AgenticCliResponse } from '../types.ts';

const SUBCOMMANDS = ['adapters', 'mine', 'get', 'set', 'ensure-verbosity'] as const;

const getFlag = (flags: AgenticCliFlags, key: string): string | undefined => {
  const value = flags[key];
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
};

const usageErr = (message: string): AgenticCliResponse => {
  return { statusCode: 400, ok: false, exitCode: 2, body: { code: 400, type: 'USAGE_ERROR', message } };
};

const resolveActor = (flags: AgenticCliFlags): HarnessConfigActor => {
  const rawActor = getFlag(flags, 'actor');
  const interactive = Boolean(flags['user-interactive']);
  if (rawActor !== undefined && rawActor !== 'agent' && rawActor !== 'user') {
    throw new Error(`Invalid --actor "${rawActor}". Expected "agent" or "user".`);
  }
  if (interactive && rawActor === 'agent') {
    throw new Error('Conflicting flags: --user-interactive cannot be combined with --actor agent.');
  }
  return interactive || rawActor === 'user' ? 'user' : 'agent';
};

const buildOptions = (event: AgenticCliEvent, actor: HarnessConfigActor): HarnessConfigOptions => {
  const homeArg = getFlag(event.flags, 'home');
  const configArg = getFlag(event.flags, 'config-path');
  const harnessArg = getFlag(event.flags, 'harness');
  const harnesses = harnessArg && harnessArg !== 'all' ? harnessArg.split(',').map((s) => s.trim()).filter(Boolean) : undefined;
  return {
    actor,
    ...(homeArg === undefined ? {} : { homeDir: path.resolve(event.cwd, homeArg) }),
    ...(configArg === undefined ? {} : { configPath: path.resolve(event.cwd, configArg) }),
    ...(harnesses === undefined ? {} : { harnesses }),
    dryRun: Boolean(event.flags['dry-run']),
  };
};

const formatMined = (items: readonly MinedHarnessSetting[], compact: boolean): string => {
  const lines = items.map((i) => `${i.harness}: status=${i.status} verbosity=${i.verbosity ?? 'unset'} keys=${i.keys.length} skills=${i.skillsPresent}`);
  return compact ? lines.join(' | ') : lines.join('\n');
};

const formatEnsure = (items: readonly EnsureVerbosityResult[], compact: boolean): string => {
  const lines = items.map((i) => (i.status === 'suggest-user' ? `${i.harness}: suggest-user (${i.userHint ?? ''})` : `${i.harness}: ${i.status} (${i.verbosityKey}=${i.targetVerbosity})`));
  return compact ? lines.join(' | ') : lines.join('\n');
};

const okResponse = <T>(message: string, data: T, json: boolean, rawText: string): AgenticCliResponse<T> => {
  return { statusCode: 200, ok: true, exitCode: 0, ...(json ? {} : { rawText }), body: { code: 200, type: 'OK', message, data } };
};

/** Handles `build-once-agentic config <adapters|mine|get|set|ensure-verbosity> [flags]`. */
export const handleAgenticConfig = async (event: AgenticCliEvent): Promise<AgenticCliResponse> => {
  const sub = event.args?.[0];
  if (!sub || !SUBCOMMANDS.some((item) => item === sub)) {
    return usageErr(`Usage: build-once-agentic config <${SUBCOMMANDS.join('|')}> [flags]`);
  }

  const json = Boolean(event.flags['json']);
  const compact = Boolean(event.flags['compact']);

  try {
    const actor = resolveActor(event.flags);
    const opts = buildOptions(event, actor);

    if (sub === 'adapters') {
      const all = DEFAULT_HARNESS_CONFIG_REGISTRY.list().map((a) => a.descriptor);
      const list = opts.harnesses ? all.filter((d) => opts.harnesses?.includes(d.id)) : all;
      const text = list.map((d) => `${d.id}: config=${d.configPath} verbosityKey=${d.verbosityKey} protected=${d.protectedPaths.length > 0}`).join(compact ? ' | ' : '\n');
      return okResponse('Listed harness adapters', { adapters: list }, json, text);
    }

    if (sub === 'mine') {
      const mined = mineHarnessSettings(opts);
      return okResponse('Mined harness settings', { actor, harnesses: mined }, json, formatMined(mined, compact));
    }

    if (sub === 'ensure-verbosity') {
      const targetRaw = getFlag(event.flags, 'target') ?? 'high';
      if (!isVerbosityLevel(targetRaw)) return usageErr(`Invalid --target "${targetRaw}". Expected low, medium, or high.`);

      const harnessId = getFlag(event.flags, 'harness') ?? 'all';
      const results = ensureHighVerbosity({ ...opts, harnessId, targetVerbosity: targetRaw });
      const invalid = results.find((r) => r.status === 'invalid-json');

      if (invalid) {
        return { statusCode: 422, ok: false, exitCode: 1, ...(json ? {} : { rawText: formatEnsure(results, compact) }), body: { code: 422, type: 'INVALID_JSON', message: invalid.error ?? 'Invalid JSON config.', data: { actor, results } } };
      }
      return okResponse('Evaluated harness verbosity', { actor, target: targetRaw, results }, json, formatEnsure(results, compact));
    }

    const harnessId = getFlag(event.flags, 'harness');
    const key = getFlag(event.flags, 'key');
    if (!harnessId || harnessId === 'all' || !key) {
      return usageErr(`Subcommand "${sub}" requires --harness <id> (not "all") and --key <path>.`);
    }

    if (sub === 'get') {
      const res = loadHarnessSetting(harnessId, key, opts);
      if (res.status === 'protected-user-action-required') {
        const msg = `Protected settings for "${harnessId}" cannot be read in agent mode. ${res.userHint ?? ''}`.trim();
        return { statusCode: 403, ok: false, exitCode: 3, ...(json ? {} : { rawText: msg }), body: { code: 403, type: 'PROTECTED_HARNESS_SETTINGS', message: msg, data: res } };
      }
      if (res.status === 'invalid-json') {
        return { statusCode: 422, ok: false, exitCode: 1, body: { code: 422, type: 'INVALID_JSON', message: res.error ?? 'Invalid JSON config.', data: res } };
      }
      return okResponse('Loaded harness setting', res, json, `${res.harness}.${res.resolvedKey}=${res.found ? JSON.stringify(res.value) : 'unset'}`);
    }

    const value = getFlag(event.flags, 'value');
    if (value === undefined) return usageErr('Subcommand "set" requires --value <val>.');

    const res = setHarnessSetting(harnessId, key, value, opts);
    if (res.status === 'protected-user-action-required') {
      const msg = `Protected settings for "${harnessId}" cannot be modified in agent mode. ${res.userHint ?? ''}`.trim();
      return { statusCode: 403, ok: false, exitCode: 3, ...(json ? {} : { rawText: msg }), body: { code: 403, type: 'PROTECTED_HARNESS_SETTINGS', message: msg, data: res } };
    }
    if (res.status === 'invalid-json') {
      return { statusCode: 422, ok: false, exitCode: 1, body: { code: 422, type: 'INVALID_JSON', message: res.error ?? 'Invalid JSON config.', data: res } };
    }
    return okResponse('Updated harness setting', res, json, `${res.harness}.${res.resolvedKey}=${JSON.stringify(res.newValue)} (${res.status})`);
  } catch (err: unknown) {
    return usageErr(err instanceof Error ? err.message : String(err));
  }
};
