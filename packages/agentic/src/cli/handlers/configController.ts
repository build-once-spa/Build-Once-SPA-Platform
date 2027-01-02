import path from 'node:path';
import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { CONFIG_JSON_ERROR } from '#agentic/constants/atomicTokens';
import { DEFAULT_HARNESS_CONFIG_REGISTRY } from '#agentic/harnessConfig/adapters';
import { ensureHighVerbosity } from '#agentic/harnessConfig/ensureVerbosity';
import { isVerbosityLevel } from '#agentic/harnessConfig/jsonFileIo';
import { loadHarnessSetting, mineHarnessSettings, setHarnessSetting } from '#agentic/harnessConfig/operations';
import type {
  EnsureVerbosityResult,
  HarnessConfigActor,
  HarnessConfigOptions,
  MinedHarnessSetting,
} from '#agentic/harnessConfig/types';
import {
  CLI_FILTER_SCOPES,
  CLI_RESPONSE_TYPES,
  createCliError,
  createCliOk,
  createCliUsageError,
  isCliFilterScope,
} from '../contextControllerHelpers.ts';
import { AGENTIC_CLI_FLAGS } from '../constants/cliFlags.ts';
import type { AgenticCliEvent, AgenticCliFlags, AgenticCliResponse } from '../types.ts';

const SUBCOMMANDS = ['adapters', 'mine', 'get', 'set', 'ensure-verbosity'] as const;

const getFlag = (flags: AgenticCliFlags, key: string): string | undefined => {
  const value = flags[key];
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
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
  const homeArg = getFlag(event.flags, AGENTIC_CLI_FLAGS.HOME);
  const configArg = getFlag(event.flags, 'config-path');
  const harnessArg = getFlag(event.flags, AGENTIC_CLI_FLAGS.HARNESS);
  const harnesses = harnessArg && !isCliFilterScope(harnessArg) ? harnessArg.split(',').map((s) => s.trim()).filter(Boolean) : undefined;
  return {
    actor,
    ...(homeArg === undefined ? {} : { homeDir: path.resolve(event.cwd, homeArg) }),
    ...(configArg === undefined ? {} : { configPath: path.resolve(event.cwd, configArg) }),
    ...(harnesses === undefined ? {} : { harnesses }),
    dryRun: Boolean(event.flags[AGENTIC_CLI_FLAGS.DRY_RUN]),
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

const okResponse = <T>(message: string, data: T, json: boolean, rawText: string): AgenticCliResponse<T> =>
  createCliOk(message, data, { exitCode: 0, ...(json ? {} : { rawText }) });

const harnessErrorResponse = (
  harnessId: string,
  action: 'read' | 'modified',
  res: ReturnType<typeof loadHarnessSetting> | ReturnType<typeof setHarnessSetting>,
  json: boolean,
): AgenticCliResponse | undefined => {
  if (res.status === 'protected-user-action-required') {
    const msg = `Protected settings for "${harnessId}" cannot be ${action} in agent mode. ${res.userHint ?? ''}`.trim();
    return createCliError(CLI_RESPONSE_TYPES.PROTECTED_HARNESS_SETTINGS, msg, {
      statusCode: HTTP_STATUS.FORBIDDEN,
      exitCode: 3,
      ...(json ? {} : { rawText: msg }),
      data: res,
    });
  }
  if (res.status === CONFIG_JSON_ERROR.INVALID_JSON) {
    return createCliError(CLI_RESPONSE_TYPES.INVALID_JSON, res.error ?? 'Invalid JSON config.', {
      statusCode: HTTP_STATUS.UNPROCESSABLE_ENTITY,
      exitCode: 1,
      data: res,
    });
  }
  return undefined;
};

/** Handles `build-once-agentic config <adapters|mine|get|set|ensure-verbosity> [flags]`. */
export const handleAgenticConfig = async (event: AgenticCliEvent): Promise<AgenticCliResponse> => {
  const sub = event.args?.[0];
  if (!sub || !SUBCOMMANDS.some((item) => item === sub)) {
    return createCliUsageError(`Usage: build-once-agentic config <${SUBCOMMANDS.join('|')}> [flags]`);
  }

  const json = Boolean(event.flags[AGENTIC_CLI_FLAGS.JSON]);
  const compact = Boolean(event.flags[AGENTIC_CLI_FLAGS.COMPACT]);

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
      if (!isVerbosityLevel(targetRaw)) return createCliUsageError(`Invalid --target "${targetRaw}". Expected low, medium, or high.`);

      const harnessId = getFlag(event.flags, AGENTIC_CLI_FLAGS.HARNESS) ?? CLI_FILTER_SCOPES.ALL;
      const results = ensureHighVerbosity({ ...opts, harnessId, targetVerbosity: targetRaw });
      const invalid = results.find((r) => r.status === CONFIG_JSON_ERROR.INVALID_JSON);

      if (invalid) {
        return createCliError(CLI_RESPONSE_TYPES.INVALID_JSON, invalid.error ?? 'Invalid JSON config.', {
          statusCode: HTTP_STATUS.UNPROCESSABLE_ENTITY,
          exitCode: 1,
          ...(json ? {} : { rawText: formatEnsure(results, compact) }),
          data: { actor, results },
        });
      }
      return okResponse('Evaluated harness verbosity', {
        actor,
        target: targetRaw,
        results,
      }, json, formatEnsure(results, compact));
    }

    const harnessId = getFlag(event.flags, AGENTIC_CLI_FLAGS.HARNESS);
    const key = getFlag(event.flags, 'key');
    if (!harnessId || isCliFilterScope(harnessId) || !key) {
      return createCliUsageError(`Subcommand "${sub}" requires --harness <id> (not "${CLI_FILTER_SCOPES.ALL}") and --key <path>.`);
    }

    if (sub === 'get') {
      const res = loadHarnessSetting(harnessId, key, opts);
      const err = harnessErrorResponse(harnessId, 'read', res, json);
      if (err) return err;

      return okResponse('Loaded harness setting', res, json, `${res.harness}.${res.resolvedKey}=${res.found ? JSON.stringify(res.value) : 'unset'}`);
    }

    const value = getFlag(event.flags, 'value');
    if (value === undefined) return createCliUsageError('Subcommand "set" requires --value <val>.');

    const res = setHarnessSetting(harnessId, key, value, opts);
    const err = harnessErrorResponse(harnessId, 'modified', res, json);
    if (err) return err;

    return okResponse('Updated harness setting', res, json, `${res.harness}.${res.resolvedKey}=${JSON.stringify(res.newValue)} (${res.status})`);
  } catch (err: unknown) {
    return createCliUsageError(err instanceof Error ? err.message : String(err));
  }
};
