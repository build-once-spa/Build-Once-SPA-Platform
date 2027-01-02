import path from 'node:path';
import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { ProtectedHarnessSettingsError } from '#agentic/harnessConfig/protectedBoundary';
import { AGENTIC_CLI_FLAGS } from '../constants/cliFlags.ts';
import { CLI_RESPONSE_TYPES } from '../contextControllerHelpers.ts';
import type { AgenticCliEvent, AgenticCliResponse } from '../types.ts';
import {
  getSkillFlag,
  parseSkillsCsv,
} from './skills/skillsControllerHelpers.ts';
import {
  runSkillsBootstrapSubcommand,
  runSkillsListOrDoctor,
  runSkillsSyncOrExpose,
} from './skills/skillsControllerRunners.ts';
import { handleSkillsMineSubcommand } from './skillsMineHelper.ts';

const SUBCOMMANDS = [
  'list',
  'doctor',
  'sync',
  'bootstrap',
  'expose',
  'mine',
  'install',
  'check',
] as const;

const skillsUsageErr = (message: string): AgenticCliResponse => ({
  statusCode: HTTP_STATUS.BAD_REQUEST,
  ok: false,
  exitCode: 2,
  body: {
    code: HTTP_STATUS.BAD_REQUEST,
    type: CLI_RESPONSE_TYPES.USAGE_ERROR,
    message,
  },
});

/** Handles `build-once-agentic skills <list|doctor|sync|bootstrap|expose|mine> [flags]`. */
export const handleAgenticSkills = async (event: AgenticCliEvent): Promise<AgenticCliResponse> => {
  const sub = event.args?.[0];
  if (!sub || !SUBCOMMANDS.some((item) => item === sub)) {
    return skillsUsageErr('Usage: build-once-agentic skills <list|doctor|sync|bootstrap|expose|mine> [flags]');
  }
  if (sub === 'mine') return handleSkillsMineSubcommand(event);

  const json = Boolean(event.flags[AGENTIC_CLI_FLAGS.JSON]);
  const compact = Boolean(event.flags[AGENTIC_CLI_FLAGS.COMPACT]);
  const dryRun = Boolean(event.flags[AGENTIC_CLI_FLAGS.DRY_RUN]);
  const rootArg = getSkillFlag(event.flags, AGENTIC_CLI_FLAGS.ROOT);
  const homeArg = getSkillFlag(event.flags, AGENTIC_CLI_FLAGS.HOME);

  const storeArg = getSkillFlag(event.flags, AGENTIC_CLI_FLAGS.STORE_DIR);
  const rootDir = rootArg ? path.resolve(event.cwd, rootArg) : event.cwd;
  const homeDir = homeArg ? path.resolve(event.cwd, homeArg) : undefined;
  const storeDir = storeArg ? path.resolve(event.cwd, storeArg) : undefined;
  const fromDirs = parseSkillsCsv(getSkillFlag(event.flags, 'from'));
  const skills = parseSkillsCsv(getSkillFlag(event.flags, AGENTIC_CLI_FLAGS.SKILLS));

  const regOpts = {
    rootDir,
    ...(homeDir ? { homeDir } : {}),
    ...(storeDir ? { storeDir } : {}),
    ...(fromDirs ? { fromDirs } : {}),
  };

  try {
    if (sub === 'list' || sub === 'doctor') {
      return runSkillsListOrDoctor({
        sub,
        json,
        compact,
        strict: Boolean(event.flags['strict']),
        ...(skills ? { skills } : {}),
        regOpts,
      });
    }

    const scopeRaw = getSkillFlag(event.flags, AGENTIC_CLI_FLAGS.SCOPE) ?? 'user';
    const modeRaw = getSkillFlag(event.flags, AGENTIC_CLI_FLAGS.MODE) ?? 'copy';
    const targetDirArg = getSkillFlag(event.flags, AGENTIC_CLI_FLAGS.TARGET_DIR);
    const harnessRaw = getSkillFlag(event.flags, AGENTIC_CLI_FLAGS.HARNESSES) ?? getSkillFlag(event.flags, AGENTIC_CLI_FLAGS.HARNESS);

    if (scopeRaw !== 'user' && scopeRaw !== 'project') {
      return skillsUsageErr(`Invalid --scope "${scopeRaw}". Expected "user" or "project".`);
    }
    if (modeRaw !== 'copy' && modeRaw !== 'symlink') {
      return skillsUsageErr(`Invalid --mode "${modeRaw}". Expected "copy" or "symlink".`);
    }
    if (targetDirArg !== undefined && harnessRaw !== undefined) {
      return skillsUsageErr('Specify either --target-dir or --harnesses/--harness, not both.');
    }

    const scope = scopeRaw === 'project' ? ('project' as const) : ('user' as const);
    const mode = modeRaw === 'symlink' ? ('symlink' as const) : ('copy' as const);
    const harnesses = harnessRaw && harnessRaw !== 'all' ? parseSkillsCsv(harnessRaw) ?? ('all' as const) : ('all' as const);
    const registry = getSkillFlag(event.flags, AGENTIC_CLI_FLAGS.REGISTRY);
    const packages = parseSkillsCsv(getSkillFlag(event.flags, AGENTIC_CLI_FLAGS.PACKAGES));

    if (sub === 'bootstrap') {
      return runSkillsBootstrapSubcommand({
        json,
        dryRun,
        ...(storeDir ? { storeDir } : {}),
        ...(homeDir ? { homeDir } : {}),
        ...(registry ? { registry } : {}),
        ...(packages ? { packages } : {}),
        ...(harnessRaw ? { harnessRaw } : {}),
        harnesses,
        scope,
        mode,
        regOpts,
      });
    }

    const check = sub === 'check' || Boolean(event.flags[AGENTIC_CLI_FLAGS.CHECK]);
    return runSkillsSyncOrExpose({
      sub,
      json,
      compact,
      check,
      installDefaults: Boolean(event.flags['install-defaults']),
      ...(registry ? { registry } : {}),
      ...(packages ? { packages } : {}),
      common: {
        ...regOpts,
        projectDir: rootDir,
        scope,
        mode,
        prune: Boolean(event.flags['prune']),
        dryRun,
        check,
        ...(skills ? { skills } : {}),
        ...(targetDirArg ? { targetDir: path.resolve(event.cwd, targetDirArg) } : { harnesses }),
      },
    });
  } catch (err: unknown) {
    if (err instanceof ProtectedHarnessSettingsError) {
      return {
        statusCode: HTTP_STATUS.FORBIDDEN,
        ok: false,
        exitCode: 3,
        body: {
          code: HTTP_STATUS.FORBIDDEN,
          type: 'PROTECTED_HARNESS_SETTINGS',
          message: err.message,
        },
      };
    }
    return skillsUsageErr(err instanceof Error ? err.message : String(err));
  }
};
