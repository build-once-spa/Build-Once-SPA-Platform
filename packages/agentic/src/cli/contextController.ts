import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { resolveContextRule } from '@build-once-spa/governance/context';
import {
  createErr,
  createOk,
  getOptionalFlag,
} from './contextControllerHelpers.ts';
import { handleRenderProfile } from './contextProfileHelper.ts';
import { handleContextComposeCommand } from './handlers/contextComposeController.ts';
import { handleContextCoverageCommand } from './contextCoverageController.ts';
import { handleContextHooksCommand } from './contextHooksController.ts';
import { handleContextInstallCommand } from './contextInstallController.ts';
import { handleContextCompileBase } from './helpers/contextCompileBaseAction.ts';
import { handleContextAuditMechanical } from './helpers/contextAuditMechanicalAction.ts';
import { handleContextLifecycleSubcommand } from './helpers/contextCheckAction.ts';
import { handleContextRuleList } from './helpers/contextRuleListAction.ts';
import { handleBundleSubcommand, handleCheckDuplicatesSubcommand } from './helpers/contextSubcommands.ts';
import { handleContextMineSignals } from './helpers/contextMineSignalsAction.ts';
import { AGENTIC_CLI_FLAGS } from './constants/cliFlags.ts';
import type { AgenticCliEvent, AgenticCliResponse } from './types.ts';

const SUBCOMMANDS = [
  'init',
  'sync',
  'check',
  'install',
  'handoff',
  'render-profile',
  'bundle',
  'compose',
  'check-duplicates',
  'check-coverage',
  'check-hooks',
  'mine-signals',
  'rule',
  'compile-base',
  'audit-mechanical',
] as const;

/** Handles canonical `build-once-agentic context init|sync|check|handoff`. */
export const handleAgenticContext = async (event: AgenticCliEvent): Promise<AgenticCliResponse> => {
  const sub = event.args?.[0];
  if (!sub || !SUBCOMMANDS.some((item) => item === sub)) {
    return createErr(
      `Usage: build-once-agentic context <${SUBCOMMANDS.join('|')}> [--root <dir>] [--config <path>] [--dry-run] [--report] [--json]`,
      HTTP_STATUS.BAD_REQUEST,
      2,
    );
  }

  const rootDir = getOptionalFlag(event.flags, AGENTIC_CLI_FLAGS.ROOT) ?? event.cwd;
  const json = Boolean(event.flags[AGENTIC_CLI_FLAGS.JSON]);
  const dryRun = Boolean(event.flags[AGENTIC_CLI_FLAGS.DRY_RUN]);

  if (sub === 'mine-signals') {
    return handleContextMineSignals(event);
  }

  try {
    const loaded = await event.services.loadGovernanceConfig(rootDir, getOptionalFlag(event.flags, 'config'));
    const settings = loaded.config.aiContext;
    const text = (value: string): string | undefined => (json ? undefined : value);

    if (sub === 'compile-base') {
      return await handleContextCompileBase(event, rootDir, dryRun, text);
    }

    if (sub === 'audit-mechanical') {
      return await handleContextAuditMechanical(event, rootDir, loaded, text);
    }

    if (sub === 'rule') {
      const action = event.args?.[1];
      if (action === 'list') {
        return handleContextRuleList(event, rootDir, settings, text);
      }
      const requestedId = event.args?.[2] ?? getOptionalFlag(event.flags, 'id');
      if (action !== 'resolve' || !requestedId) {
        return createErr('Usage: build-once-agentic context rule <resolve <ID>|list [--cue <CUE>] [--tier <MUST|SHOULD>]> [--root <dir>] [--config <path>] [--examples] [--compact] [--json]', HTTP_STATUS.BAD_REQUEST, 2);
      }

      const outcome = await resolveContextRule({
        rootDir,
        settings,
        rfcScoreRef: loaded.config.rfcScore.rfcRef,
        requestedId,
        compact: Boolean(event.flags[AGENTIC_CLI_FLAGS.COMPACT]),
        examples: Boolean(event.flags['examples']),
        ...(event.services.contextManifestLoader !== undefined
          ? { loadManifest: event.services.contextManifestLoader }
          : {}),
      });
      if (outcome.ok) return createOk(outcome.message, outcome.data, json ? undefined : outcome.rawText);
      return createErr(outcome.message, outcome.statusCode, outcome.exitCode, outcome.data);
    }

    if (sub === 'render-profile') {
      return await handleRenderProfile(event, rootDir, loaded);
    }

    if (sub === 'check-coverage') {
      return handleContextCoverageCommand(rootDir, settings.coverage, text);
    }

    if (sub === 'check-hooks') {
      return handleContextHooksCommand(rootDir, settings.hooks, text);
    }

    if (sub === 'install') {
      const harnesses = getOptionalFlag(event.flags, AGENTIC_CLI_FLAGS.HARNESSES);
      const scope = getOptionalFlag(event.flags, AGENTIC_CLI_FLAGS.SCOPE);
      return handleContextInstallCommand(rootDir, settings.install, {
        check: Boolean(event.flags[AGENTIC_CLI_FLAGS.CHECK]),
        dryRun,
        text,
        ...(event.flags[AGENTIC_CLI_FLAGS.SKILLS] ? { skills: event.flags[AGENTIC_CLI_FLAGS.SKILLS] } : {}),
        ...(harnesses !== undefined ? { harnesses } : {}),
        ...(scope !== undefined ? { scope } : {}),
      });
    }

    if (sub === 'bundle') {
      return handleBundleSubcommand(rootDir, settings, dryRun, text);
    }

    if (sub === 'compose') {
      return await handleContextComposeCommand(event, rootDir);
    }

    if (sub === 'check-duplicates') {
      return handleCheckDuplicatesSubcommand(event, rootDir, settings, text);
    }

    if (sub === 'init' || sub === 'sync' || sub === 'check' || sub === 'handoff') {
      return await handleContextLifecycleSubcommand({
        sub,
        event,
        rootDir,
        loaded,
        dryRun,
        text,
      });
    }

    return createErr(`Usage: build-once-agentic context <${SUBCOMMANDS.join('|')}> [--root <dir>] [--config <path>]`, HTTP_STATUS.BAD_REQUEST, 2);
  } catch (err: unknown) {
    return createErr(err instanceof Error ? err.message : String(err), HTTP_STATUS.BAD_REQUEST, 2);
  }
};
