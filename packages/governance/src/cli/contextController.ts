import fs from 'node:fs';
import path from 'node:path';
import {
  buildContextReport,
  formatContextReport,
  type ContextReport,
} from '../context/contextReport.ts';
import { checkContext } from '../context/contextCheck.ts';
import { buildHandoff, writeHandoff } from '../context/contextHandoff.ts';
import { initContext } from '../context/contextInit.ts';
import { renderContextBody, renderForKind } from '../context/contextRender.ts';
import { resolveContextRule } from '../context/contextRuleResolve.ts';
import { resolveRfcPin } from '../context/contextPins.ts';
import { loadContextSources } from '../context/contextSource.ts';
import { syncContext } from '../context/contextSync.ts';
import { getOptionalFlag } from './flagUtils.ts';
import { createGovFailure, createGovSuccess } from './responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from './types.ts';

const SUBCOMMANDS = ['init', 'sync', 'check', 'handoff', 'rule'] as const;

/** Deprecation warning emitted by `build-once-gov context` ahead of removal in `0.2.0` (`RFC-001 §7.4`). */
export const CONTEXT_DEPRECATION_NOTICE =
  '[DEPRECATED] "build-once-gov context" has moved to "@build-once-spa/agentic" ("build-once-agentic context ...") and will be removed in @build-once-spa/governance@0.2.0.';

const DEPRECATION_META = {
  deprecated: true,
  sunsetVersion: '0.2.0',
  replacement: 'build-once-agentic context',
} as const;

/** Exit code contract for `context`: 0 ok, 1 findings, 2 usage/config error. */
const usageError = (message: string): GovernanceCliResponse => ({
  ...createGovFailure('Context Usage Error', message, 400),
  exitCode: 2,
});

const withExit = (response: GovernanceCliResponse, exitCode: number): GovernanceCliResponse => ({ ...response, exitCode });

async function buildReport(event: GovernanceCliEvent, rootDir: string, loaded: Awaited<ReturnType<GovernanceCliEvent['services']['loadGovernanceConfig']>>): Promise<ContextReport | null> {
  const settings = loaded.config.aiContext;
  const sources = loadContextSources(rootDir, settings);
  if (!sources) return null;

  const pin = await resolveRfcPin(rootDir, settings, loaded.config.rfcScore.rfcRef, event.services.contextManifestLoader);
  const l0 = Buffer.byteLength(renderForKind('agents-md', renderContextBody(sources, pin, settings.rules)), 'utf8');

  return buildContextReport(rootDir, settings, sources, l0);
}

function formatFindings(findings: readonly { severity: string; code: string; path: string; message: string }[]): string {
  if (findings.length === 0) return 'context check: 0 findings, 0 drift.';

  return findings.map((f) => `${f.severity.toUpperCase()} ${f.code} ${f.path}: ${f.message}`).join('\n');
}

/**
 * Handles `build-once-gov context init|sync|check|handoff`.
 * @deprecated Moved to `@build-once-spa/agentic` (`build-once-agentic context`); scheduled for removal in `@build-once-spa/governance@0.2.0`.
 */
export async function handleContext(event: GovernanceCliEvent): Promise<GovernanceCliResponse> {
  const warn = event.services.warn ?? ((message: string) => { process.stderr.write(`${message}\n`); });
  warn(CONTEXT_DEPRECATION_NOTICE);

  const sub = event.args?.[0];
  if (!sub || !(SUBCOMMANDS as readonly string[]).includes(sub)) {
    return usageError(`Usage: build-once-gov context <${SUBCOMMANDS.join('|')}> [--config <path>] [--dry-run] [--report] [--json]`);
  }

  const rootDir = getOptionalFlag(event.flags, 'root') ?? event.cwd;
  const json = Boolean(event.flags['json']);
  const dryRun = Boolean(event.flags['dry-run']);

  try {
    const loaded = await event.services.loadGovernanceConfig(rootDir, getOptionalFlag(event.flags, 'config'));
    const settings = loaded.config.aiContext;
    const refs = { rootDir, settings, rfcScoreRef: loaded.config.rfcScore.rfcRef };

    const text = (value: string | undefined): string | undefined => (json ? undefined : value);

    if (sub === 'rule') {
      const action = event.args?.[1];
      const requestedId = event.args?.[2] ?? getOptionalFlag(event.flags, 'id');
      if (action !== 'resolve' || !requestedId) {
        return usageError(`Usage: build-once-gov context rule resolve <ID> [--root <dir>] [--config <path>] [--compact] [--json]`);
      }

      const outcome = await resolveContextRule({
        rootDir,
        settings,
        rfcScoreRef: loaded.config.rfcScore.rfcRef,
        requestedId,
        compact: Boolean(event.flags['compact']),
        loadManifest: event.services.contextManifestLoader,
      });
      const raw = text(outcome.rawText);
      if (outcome.ok) {
        return { ...createGovSuccess(outcome.message, outcome.data, 200), ...(raw === undefined ? {} : { rawText: raw }) };
      }

      const failed = createGovFailure('Rule Resolve Failed', outcome.message, outcome.statusCode, outcome.data);
      return withExit({ ...failed, ...(raw === undefined ? {} : { rawText: raw }), ...DEPRECATION_META }, outcome.exitCode);
    }

    const wantsReport = Boolean(event.flags['report']);
    const report = wantsReport ? await buildReport(event, rootDir, loaded) : null;
    const reportText = report ? `\n${formatContextReport(report)}` : '';

    if (sub === 'init') {
      const actions = initContext({ rootDir, settings, force: Boolean(event.flags['force']), dryRun });

      return createGovSuccess('Context scaffold', { actions, dryRun, ...DEPRECATION_META }, 200, text(actions.map((a) => `${a.status} ${a.path}`).join('\n')));
    }

    if (sub === 'sync') {
      const result = await syncContext({ ...refs, dryRun, loadManifest: event.services.contextManifestLoader });
      if (result.sourceMissing) return usageError('No .ai/core.md found; run `build-once-gov context init` first.');
      if (result.findings.some((finding) => finding.severity === 'error')) {
        const detail = result.findings.map((finding) => `${finding.code} ${finding.path}: ${finding.message}`).join('\n');
        return withExit(createGovFailure('Context Rule Registry Invalid', 'Context sync aborted due to rule registry findings.', 422, { ...result, report, ...DEPRECATION_META }, json ? undefined : detail), 1);
      }
      const lines = result.entries.map((e) => `${e.status} ${e.path}`).join('\n');

      return createGovSuccess('Context synced', { ...result, report, ...DEPRECATION_META }, 200, text(`${lines}${reportText}`));
    }

    if (sub === 'check') {
      const result = await checkContext({ ...refs, loadManifest: event.services.contextManifestLoader, now: event.services.now?.() });
      const body = text(`${formatFindings(result.findings)}${reportText}`);
      if (result.findings.some((f) => f.code === 'source-missing')) return withExit(createGovFailure('Context Source Missing', 'No .ai/core.md found; run `context init`.', 400, { ...result, report }, body), 2);
      if (!result.ok) return withExit(createGovFailure('Context Check Failed', 'Context check found errors.', 422, { ...result, report }, body), 1);

      return createGovSuccess('Context check passed', { ...result, report, ...DEPRECATION_META }, 200, body);
    }

    const notesFlag = getOptionalFlag(event.flags, 'notes');
    const notesPath = notesFlag ? path.resolve(rootDir, notesFlag) : undefined;
    if (notesPath && !fs.existsSync(notesPath)) return usageError(`Notes file not found: ${notesFlag}`);

    const markdown = await buildHandoff({
      rootDir,
      settings,
      sources: loadContextSources(rootDir, settings),
      notes: notesPath ? fs.readFileSync(notesPath, 'utf8') : undefined,
      now: event.services.now?.(),
      probe: event.services.handoffProbe,
    });
    const written = dryRun ? null : writeHandoff(rootDir, settings, markdown);

    return createGovSuccess('Handoff ledger', { dryRun, written: written ? settings.handoff.path : null, markdown, ...DEPRECATION_META }, 200, text(dryRun ? markdown : `wrote ${settings.handoff.path}`));
  } catch (err) {
    return usageError(err instanceof Error ? err.message : String(err));
  }
}
