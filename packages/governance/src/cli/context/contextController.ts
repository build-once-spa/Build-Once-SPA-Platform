import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { checkContext } from '#context/contextCheck.ts';
import { initContext } from '#context/contextInit.ts';
import { formatContextReport } from '#context/contextReport.ts';
import { syncContext } from '#context/contextSync.ts';
import { getOptionalFlag } from '../core/flagUtils.ts';
import { createGovFailure, createGovSuccess } from '../core/responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from '../core/types.ts';
import {
  buildContextStatusReport,
  contextUsageError,
  formatContextFindings,
  handleContextHandoffSubcommand,
  handleContextRuleSubcommand,
  withContextExit,
} from './contextControllerHelpers.ts';

const SUBCOMMANDS: readonly string[] = ['init', 'sync', 'check', 'handoff', 'rule'];

/** Deprecation warning emitted by `build-once-gov context` ahead of removal in `0.2.0` (`RFC-001 §7.4`). */
export const CONTEXT_DEPRECATION_NOTICE =
  '[DEPRECATED] "build-once-gov context" has moved to "@build-once-spa/agentic" ("build-once-agentic context ...") and will be removed in @build-once-spa/governance@0.2.0.';

const DEPRECATION_META = {
  deprecated: true,
  sunsetVersion: '0.2.0',
  replacement: 'build-once-agentic context',
} as const;

/**
 * Handles `build-once-gov context init|sync|check|handoff`.
 * @deprecated Moved to `@build-once-spa/agentic` (`build-once-agentic context`); scheduled for removal in `@build-once-spa/governance@0.2.0`.
 */
export const handleContext = async (event: GovernanceCliEvent): Promise<GovernanceCliResponse> => {
  const warn = event.services.warn ?? ((message: string) => { process.stderr.write(`${message}\n`); });
  warn(CONTEXT_DEPRECATION_NOTICE);

  const sub = event.args?.[0];
  if (!sub || !SUBCOMMANDS.includes(sub)) {
    return contextUsageError(`Usage: build-once-gov context <${SUBCOMMANDS.join('|')}> [--config <path>] [--dry-run] [--report] [--json]`);
  }

  const rootDir = getOptionalFlag(event.flags, 'root') ?? event.cwd;
  const json = Boolean(event.flags['json']);
  const dryRun = Boolean(event.flags['dry-run']);

  try {
    const loaded = await event.services.loadGovernanceConfig(rootDir, getOptionalFlag(event.flags, 'config'));
    const settings = loaded.config.aiContext;
    const loader = event.services.contextManifestLoader;
    const text = (value: string | undefined): string | undefined => (json ? undefined : value);

    if (sub === 'rule') return handleContextRuleSubcommand(event, rootDir, loaded, json);
    if (sub === 'handoff') return handleContextHandoffSubcommand(event, rootDir, loaded, dryRun, json);

    const wantsReport = Boolean(event.flags['report']);
    const report = wantsReport ? await buildContextStatusReport(event, rootDir, loaded) : null;
    const reportText = report ? `\n${formatContextReport(report)}` : '';

    if (sub === 'init') {
      const actions = initContext({
        rootDir,
        settings,
        force: Boolean(event.flags['force']),
        dryRun,
      });
      return createGovSuccess('Context scaffold', {
        actions,
        dryRun,
        ...DEPRECATION_META,
      }, HTTP_STATUS.OK, text(actions.map((a) => `${a.status} ${a.path}`).join('\n')));
    }

    if (sub === 'sync') {
      const result = await syncContext({
        rootDir,
        settings,
        rfcScoreRef: loaded.config.rfcScore.rfcRef,
        dryRun,
        ...(loader === undefined ? {} : { loadManifest: loader }),
      });

      if (result.sourceMissing) return contextUsageError('No .ai/core.md found; run `build-once-gov context init` first.');
      if (result.findings.some((finding) => finding.severity === 'error')) {
        const detail = result.findings.map((finding) => `${finding.code} ${finding.path}: ${finding.message}`).join('\n');
        return withContextExit(createGovFailure('Context Rule Registry Invalid', 'Context sync aborted due to rule registry findings.', HTTP_STATUS.UNPROCESSABLE_ENTITY, {
          ...result,
          report,
          ...DEPRECATION_META,
        }, json ? undefined : detail), 1);
      }

      const lines = result.entries.map((e) => `${e.status} ${e.path}`).join('\n');
      return createGovSuccess('Context synced', {
        ...result,
        report,
        ...DEPRECATION_META,
      }, HTTP_STATUS.OK, text(`${lines}${reportText}`));
    }

    const nowDate = event.services.now?.();
    const result = await checkContext({
      rootDir,
      settings,
      rfcScoreRef: loaded.config.rfcScore.rfcRef,
      ...(loader === undefined ? {} : { loadManifest: loader }),
      ...(nowDate === undefined ? {} : { now: nowDate }),
    });
    const body = text(`${formatContextFindings(result.findings)}${reportText}`);

    if (result.findings.some((f) => f.code === 'source-missing')) {
      return withContextExit(createGovFailure('Context Source Missing', 'No .ai/core.md found; run `context init`.', HTTP_STATUS.BAD_REQUEST, { ...result, report }, body), 2);
    }
    if (!result.ok) {
      return withContextExit(createGovFailure('Context Check Failed', 'Context check found errors.', HTTP_STATUS.UNPROCESSABLE_ENTITY, { ...result, report }, body), 1);
    }

    return createGovSuccess('Context check passed', {
      ...result,
      report,
      ...DEPRECATION_META,
    }, HTTP_STATUS.OK, body);
  } catch (err) {
    return contextUsageError(err instanceof Error ? err.message : String(err));
  }
};
