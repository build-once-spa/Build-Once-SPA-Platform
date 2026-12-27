import fs from 'node:fs';
import path from 'node:path';
import {
  buildHandoff,
  checkContext,
  formatContextReport,
  initContext,
  loadContextSources,
  resolveRfcPin,
  syncContext,
  writeHandoff,
} from '#agentic/context/index';
import type { EvaluatedContextProfile } from '#agentic/profiles/index';
import {
  buildContextReportForCli,
  createErr,
  createOk,
  formatContextFindings,
  getOptionalFlag,
} from '../contextControllerHelpers.ts';
import { measureL0Bytes, resolveProfileReports } from '../contextProfileHelper.ts';
import { handleHandoffArtifactAction } from '../handoffArtifactAction.ts';
import type { AgenticCliEvent, AgenticCliResponse } from '../types.ts';

type LoadedGovernance = Awaited<ReturnType<AgenticCliEvent['services']['loadGovernanceConfig']>>;

export async function handleContextLifecycleSubcommand(options: {
  readonly sub: 'init' | 'sync' | 'check' | 'handoff';
  readonly event: AgenticCliEvent;
  readonly rootDir: string;
  readonly loaded: LoadedGovernance;
  readonly dryRun: boolean;
  readonly text: (v: string) => string | undefined;
}): Promise<AgenticCliResponse> {
  const { sub, event, rootDir, loaded, dryRun, text } = options;
  const settings = loaded.config.aiContext;
  const refs = { rootDir, settings, rfcScoreRef: loaded.config.rfcScore.rfcRef };
  const profileFlag = getOptionalFlag(event.flags, 'profile');

  const report = event.flags['report'] || profileFlag ? await buildContextReportForCli(event, rootDir, loaded) : null;
  let profileReports: readonly EvaluatedContextProfile[] | null = null;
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
    const result = await syncContext({
      ...refs,
      dryRun,
      ...(event.services.contextManifestLoader !== undefined
        ? { loadManifest: event.services.contextManifestLoader }
        : {}),
    });
    if (result.sourceMissing) return createErr('No .ai/core.md found; run `build-once-agentic context init` first.', 400, 2);
    if (result.findings.some((finding) => finding.severity === 'error')) {
      return createErr('Context rule registry invalid; sync aborted.', 422, 1, { ...result, report, profileReports });
    }

    const lines = result.entries.map((e) => `${e.status} ${e.path}`).join('\n');
    return createOk('Context synced', { ...result, report, profileReports }, text(`${lines}${reportText}`));
  }

  if (sub === 'check') {
    const now = event.services.now?.();
    const result = await checkContext({
      ...refs,
      ...(event.services.contextManifestLoader !== undefined
        ? { loadManifest: event.services.contextManifestLoader }
        : {}),
      ...(now !== undefined ? { now } : {}),
    });

    const compact = Boolean(event.flags['compact']);
    const profileList = profileReports ?? [];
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

  const artifactAction = handleHandoffArtifactAction(event, rootDir, text, loaded.config.workLog);
  if (artifactAction !== null) return artifactAction;

  const notesFlag = getOptionalFlag(event.flags, 'notes');
  const notesPath = notesFlag ? path.resolve(rootDir, notesFlag) : undefined;
  if (notesPath && !fs.existsSync(notesPath)) {
    return createErr(`Notes file not found: ${notesFlag}`, 400, 2);
  }

  const notes = notesPath ? fs.readFileSync(notesPath, 'utf8') : undefined;
  const now = event.services.now?.();

  const markdown = await buildHandoff({
    rootDir,
    settings,
    sources: loadContextSources(rootDir, settings),
    ...(notes !== undefined ? { notes } : {}),
    ...(now !== undefined ? { now } : {}),
    ...(event.services.handoffProbe !== undefined ? { probe: event.services.handoffProbe } : {}),
  });
  const written = dryRun ? null : writeHandoff(rootDir, settings, markdown);

  return createOk(
    'Handoff ledger',
    { dryRun, written: written ? settings.handoff.path : null, markdown },
    text(dryRun ? markdown : `wrote ${settings.handoff.path}`),
  );
}
