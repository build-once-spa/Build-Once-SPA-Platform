import fs from 'node:fs';
import path from 'node:path';
import {
  ContextBundleError,
  analyzeContextDuplicates,
  buildHandoff,
  checkContext,
  formatContextDuplicateReport,
  formatContextReport,
  initContext,
  loadContextSources,
  resolveContextRule,
  resolveRfcPin,
  syncContext,
  writeContextBundle,
  writeHandoff,
} from '../context/index.ts';
import {
  buildContextReportForCli,
  createErr,
  createOk,
  formatContextFindings,
  getOptionalFlag,
} from './contextControllerHelpers.ts';
import {
  handleRenderProfile,
  measureL0Bytes,
  resolveProfileReports,
} from './contextProfileHelper.ts';
import { handleHandoffArtifactAction } from './handoffArtifactAction.ts';
import { handleContextCoverageCommand } from './contextCoverageController.ts';
import { handleContextHooksCommand } from './contextHooksController.ts';
import { handleContextInstallCommand } from './contextInstallController.ts';
import type { AgenticCliEvent, AgenticCliResponse } from './types.ts';

const SUBCOMMANDS = ['init', 'sync', 'check', 'install', 'handoff', 'render-profile', 'bundle', 'check-duplicates', 'check-coverage', 'check-hooks', 'rule'] as const;

/** Handles canonical `build-once-agentic context init|sync|check|handoff`. */
export async function handleAgenticContext(event: AgenticCliEvent): Promise<AgenticCliResponse> {
  const sub = event.args?.[0];
  if (!sub || !(SUBCOMMANDS as readonly string[]).includes(sub)) {
    return createErr(
      `Usage: build-once-agentic context <${SUBCOMMANDS.join('|')}> [--root <dir>] [--config <path>] [--dry-run] [--report] [--json]`,
      400,
      2,
    );
  }

  const rootDir = getOptionalFlag(event.flags, 'root') ?? event.cwd;
  const json = Boolean(event.flags['json']);
  const dryRun = Boolean(event.flags['dry-run']);

  try {
    const loaded = await event.services.loadGovernanceConfig(rootDir, getOptionalFlag(event.flags, 'config'));
    const settings = loaded.config.aiContext;
    const refs = { rootDir, settings, rfcScoreRef: loaded.config.rfcScore.rfcRef };
    const text = (value: string): string | undefined => (json ? undefined : value);

    if (sub === 'rule') {
      const action = event.args?.[1];
      const requestedId = event.args?.[2] ?? getOptionalFlag(event.flags, 'id');
      if (action !== 'resolve' || !requestedId) {
        return createErr('Usage: build-once-agentic context rule resolve <ID> [--root <dir>] [--config <path>] [--compact] [--json]', 400, 2);
      }

      const outcome = await resolveContextRule({
        rootDir,
        settings,
        rfcScoreRef: loaded.config.rfcScore.rfcRef,
        requestedId,
        compact: Boolean(event.flags['compact']),
        loadManifest: event.services.contextManifestLoader,
      });
      if (outcome.ok) return createOk(outcome.message, outcome.data, json ? undefined : outcome.rawText);
      return createErr(outcome.message, outcome.statusCode, outcome.exitCode, outcome.data);
    }

    const profileFlag = getOptionalFlag(event.flags, 'profile');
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
      return handleContextInstallCommand(rootDir, settings.install, { check: Boolean(event.flags['check']), dryRun, text });
    }

    if (sub === 'bundle') {
      if (settings.bundle === null) {
        return createErr('aiContext.bundle not configured; add { sections: [...] } to build a portable bundle.', 400, 2);
      }
      if (settings.bundle.sections.length === 0) {
        return createErr('aiContext.bundle.sections must contain at least one section.', 400, 2);
      }
      try {
        const result = writeContextBundle(rootDir, settings.bundle, { dryRun });

        const prefix = dryRun ? '[dry-run] ' : '';
        const summary = `${prefix}bundle: ${result.outputPath} (${result.bytes} bytes, ${result.entries.length} entries, ${result.sections} sections)`;

        return createOk(
          'Context bundle built',
          {
            outputPath: result.outputPath,
            written: result.written,
            dryRun,
            bytes: result.bytes,
            sections: result.sections,
            entries: result.entries,
          },
          text(summary),
        );
      } catch (err: unknown) {
        if (err instanceof ContextBundleError) {
          return createErr(err.message, 422, 1, { code: err.code, path: err.path });
        }
        throw err;
      }
    }

    if (sub === 'check-duplicates') {
      if (settings.duplicates === null) {
        return createErr('aiContext.duplicates not configured; add { roots: [...] } to run the duplicate gate.', 400, 2);
      }
      if (settings.duplicates.roots.length === 0) {
        return createErr('aiContext.duplicates.roots must contain at least one root.', 400, 2);
      }
      try {
        const report = analyzeContextDuplicates(rootDir, settings.duplicates);
        const verbose = Boolean(event.flags['verbose']) || Boolean(event.flags['v']);
        const raw = text(formatContextDuplicateReport(report, { verbose }));
        if (!report.ok) {
          const failure = createErr('Duplicate content found', 422, 1, report);
          return raw === undefined ? failure : { ...failure, rawText: raw };
        }
        return createOk('No duplicate content found', report, raw);
      } catch (err: unknown) {
        if (err instanceof RangeError) return createErr(err.message, 400, 2);
        throw err;
      }
    }

    const report = event.flags['report'] || profileFlag ? await buildContextReportForCli(event, rootDir, loaded) : null;
    let profileReports: readonly unknown[] | null = null;
    let profileText = '';

    if (report && (event.flags['report'] || profileFlag)) {
      const sources = loadContextSources(rootDir, settings);
      if (sources) {
        const pin = await resolveRfcPin(rootDir, settings, loaded.config.rfcScore.rfcRef, event.services.contextManifestLoader);
        const evaluated = resolveProfileReports(sources, measureL0Bytes(sources, pin, settings.rules), profileFlag);
        if (!evaluated.ok) return createErr(evaluated.error, 400, 2);

        profileReports = evaluated.profiles;
        profileText = `\n${evaluated.text}`;
      }
    }

    const reportText = report ? `\n${formatContextReport(report)}${profileText}` : '';

    if (sub === 'init') {
      const actions = initContext({ rootDir, settings, force: Boolean(event.flags['force']), dryRun });
      return createOk('Context scaffold', { actions, dryRun }, text(actions.map((a) => `${a.status} ${a.path}`).join('\n')));
    }

    if (sub === 'sync') {
      const result = await syncContext({ ...refs, dryRun, loadManifest: event.services.contextManifestLoader });
      if (result.sourceMissing) return createErr('No .ai/core.md found; run `build-once-agentic context init` first.', 400, 2);
      if (result.findings.some((finding) => finding.severity === 'error')) {
        return createErr('Context rule registry invalid; sync aborted.', 422, 1, { ...result, report, profileReports });
      }

      const lines = result.entries.map((e) => `${e.status} ${e.path}`).join('\n');
      return createOk('Context synced', { ...result, report, profileReports }, text(`${lines}${reportText}`));
    }

    if (sub === 'check') {
      const result = await checkContext({ ...refs, loadManifest: event.services.contextManifestLoader, now: event.services.now?.() });
      const compact = Boolean(event.flags['compact']);
      const profileList = Array.isArray(profileReports) ? (profileReports as readonly { taskClass: string; withinBudget: boolean; estActiveTokens: number }[]) : [];
      const overBudgetList = profileList.filter((p) => !p.withinBudget);
      const overBudget = Boolean(profileFlag && profileFlag !== 'all' && overBudgetList.length > 0);

      const compactPass = `PASS context check: 0 findings${profileList.length > 0 ? `, profiles=${profileList.length - overBudgetList.length}/${profileList.length} OK` : ''}`;
      const compactFail = [
        ...result.findings.map((f) => `${f.severity.toUpperCase()} ${f.code} ${f.path}: ${f.message}`),
        ...overBudgetList.map((p) => `OVER_BUDGET profile=${p.taskClass} (~${p.estActiveTokens} tok)`),
      ].join('\n');
      const raw = text(compact ? (result.ok && !overBudget ? compactPass : compactFail) : `${formatContextFindings(result.findings)}${reportText}`);

      if (result.findings.some((f) => f.code === 'source-missing')) {
        return { ...createErr('No .ai/core.md found; run `build-once-agentic context init`.', 400, 2, { ...result, report, profileReports }), ...(raw === undefined ? {} : { rawText: raw }) };
      }

      if (!result.ok || overBudget) {
        return { ...createErr('Context check failed', 422, 1, { ...result, report, profileReports }), ...(raw === undefined ? {} : { rawText: raw }) };
      }

      return createOk('Context check passed', { ...result, report, profileReports }, raw);
    }

    if (sub === 'handoff') {
      const artifactAction = handleHandoffArtifactAction(event, rootDir, text, loaded.config.workLog);
      if (artifactAction !== null) return artifactAction;

      const notesFlag = getOptionalFlag(event.flags, 'notes');
      const notesPath = notesFlag ? path.resolve(rootDir, notesFlag) : undefined;
      if (notesPath && !fs.existsSync(notesPath)) {
        return createErr(`Notes file not found: ${notesFlag}`, 400, 2);
      }

      const markdown = await buildHandoff({
        rootDir,
        settings,
        sources: loadContextSources(rootDir, settings),
        notes: notesPath ? fs.readFileSync(notesPath, 'utf8') : undefined,
        now: event.services.now?.(),
        probe: event.services.handoffProbe,
      });
      const written = dryRun ? null : writeHandoff(rootDir, settings, markdown);

      return createOk(
        'Handoff ledger',
        { dryRun, written: written ? settings.handoff.path : null, markdown },
        text(dryRun ? markdown : `wrote ${settings.handoff.path}`),
      );
    }

    return createErr(`Usage: build-once-agentic context <${SUBCOMMANDS.join('|')}> [--root <dir>] [--config <path>]`, 400, 2);
  } catch (err: unknown) {
    return createErr(err instanceof Error ? err.message : String(err), 400, 2);
  }
}
