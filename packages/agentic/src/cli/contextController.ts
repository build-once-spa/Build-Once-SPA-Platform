import fs from 'node:fs';
import path from 'node:path';
import {
  buildContextReport,
  buildHandoff,
  checkContext,
  formatContextReport,
  initContext,
  loadContextSources,
  renderContextBody,
  renderForKind,
  resolveRfcPin,
  syncContext,
  writeHandoff,
  type ContextReport,
} from '../context/index.ts';
import {
  handleRenderProfile,
  measureL0Bytes,
  resolveProfileReports,
} from './contextProfileHelper.ts';
import type { AgenticCliEvent, AgenticCliFlags, AgenticCliResponse } from './types.ts';

const SUBCOMMANDS = ['init', 'sync', 'check', 'handoff', 'render-profile'] as const;

function getOptionalFlag(flags: AgenticCliFlags, key: string): string | undefined {
  const value = flags[key];
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
}

function createOk<T>(message: string, data: T, rawText?: string): AgenticCliResponse<T> {
  return {
    statusCode: 200,
    ok: true,
    ...(rawText === undefined ? {} : { rawText }),
    body: { code: 200, type: 'OK', message, data },
  };
}

function createErr(message: string, statusCode: number, exitCode: number, data?: unknown): AgenticCliResponse {
  return {
    statusCode,
    ok: false,
    exitCode,
    body: { code: statusCode, type: statusCode === 400 ? 'USAGE_ERROR' : 'FINDINGS', message, ...(data === undefined ? {} : { data }) },
  };
}

async function buildReport(
  event: AgenticCliEvent,
  rootDir: string,
  loaded: Awaited<ReturnType<AgenticCliEvent['services']['loadGovernanceConfig']>>,
): Promise<ContextReport | null> {
  const settings = loaded.config.aiContext;
  const sources = loadContextSources(rootDir, settings);
  if (!sources) return null;

  const pin = await resolveRfcPin(rootDir, settings, loaded.config.rfcScore.rfcRef, event.services.contextManifestLoader);
  const l0 = Buffer.byteLength(renderForKind('agents-md', renderContextBody(sources, pin)), 'utf8');

  return buildContextReport(rootDir, settings, sources, l0);
}

function formatFindings(findings: readonly { severity: string; code: string; path: string; message: string }[]): string {
  if (findings.length === 0) return 'context check: 0 findings, 0 drift.';

  return findings.map((f) => `${f.severity.toUpperCase()} ${f.code} ${f.path}: ${f.message}`).join('\n');
}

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

    const profileFlag = getOptionalFlag(event.flags, 'profile');
    if (sub === 'render-profile') {
      return await handleRenderProfile(event, rootDir, loaded);
    }

    const report = event.flags['report'] || profileFlag ? await buildReport(event, rootDir, loaded) : null;
    let profileReports: readonly unknown[] | null = null;
    let profileText = '';

    if (report && (event.flags['report'] || profileFlag)) {
      const sources = loadContextSources(rootDir, settings);
      if (sources) {
        const pin = await resolveRfcPin(rootDir, settings, loaded.config.rfcScore.rfcRef, event.services.contextManifestLoader);
        const evaluated = resolveProfileReports(sources, measureL0Bytes(sources, pin), profileFlag);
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
      const raw = text(compact ? (result.ok && !overBudget ? compactPass : compactFail) : `${formatFindings(result.findings)}${reportText}`);

      if (result.findings.some((f) => f.code === 'source-missing')) {
        return { ...createErr('No .ai/core.md found; run `build-once-agentic context init`.', 400, 2, { ...result, report, profileReports }), ...(raw === undefined ? {} : { rawText: raw }) };
      }

      if (!result.ok || overBudget) {
        return { ...createErr('Context check failed', 422, 1, { ...result, report, profileReports }), ...(raw === undefined ? {} : { rawText: raw }) };
      }

      return createOk('Context check passed', { ...result, report, profileReports }, raw);
    }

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
  } catch (err: unknown) {
    return createErr(err instanceof Error ? err.message : String(err), 400, 2);
  }
}
