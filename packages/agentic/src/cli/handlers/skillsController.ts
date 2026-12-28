import path from 'node:path';
import { listBundledSkills } from '#agentic/skills/bundleSkills';
import { installBundledSkillsForHarnesses, type HarnessSkillsInstallReport } from '#agentic/skills/harnessSkills';
import { installBundledSkills } from '#agentic/skills/installSkills';
import type { InstallBundledSkillsReport } from '#agentic/skills/types';
import type { AgenticCliEvent, AgenticCliFlags, AgenticCliResponse } from '../types.ts';
import { handleSkillsMineSubcommand } from './skillsMineHelper.ts';

const SUBCOMMANDS = ['list', 'install', 'check', 'mine'] as const;

function getFlag(flags: AgenticCliFlags, key: string): string | undefined {
  const value = flags[key];
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
}

function usageErr(message: string): AgenticCliResponse {
  return { statusCode: 400, ok: false, exitCode: 2, body: { code: 400, type: 'USAGE_ERROR', message } };
}

function parseSkillsCsv(raw?: string): readonly string[] | undefined {
  if (raw === undefined) return undefined;
  const items = raw.split(',').map((s) => s.trim()).filter(Boolean);
  return items.length > 0 ? items : undefined;
}

function formatSingleReport(report: InstallBundledSkillsReport, compact: boolean): string {
  const summary = `skills dir=${report.targetDir} ok=${report.ok} installed=${report.installed.length} upToDate=${report.upToDate.length} drifted=${report.drifted.length}`;
  if (compact || report.drifted.length === 0) return summary;
  return `${summary}\ndrifted: ${report.drifted.join(', ')}`;
}

function formatMultiReport(report: HarnessSkillsInstallReport, compact: boolean): string {
  const lines = report.targets.map(
    (t) => `${t.harness}: ok=${t.report.ok} installed=${t.report.installed.length} upToDate=${t.report.upToDate.length} drifted=${t.report.drifted.length}`,
  );
  return compact ? lines.join(' | ') : lines.join('\n');
}

/** Handles `build-once-agentic skills <list|install|check> [flags]`. */
export async function handleAgenticSkills(event: AgenticCliEvent): Promise<AgenticCliResponse> {
  const sub = event.args?.[0];
  if (!sub || !SUBCOMMANDS.some((item) => item === sub)) {
    return usageErr(`Usage: build-once-agentic skills <${SUBCOMMANDS.join('|')}> [flags]`);
  }

  const json = Boolean(event.flags['json']);
  const compact = Boolean(event.flags['compact']);
  const skills = parseSkillsCsv(getFlag(event.flags, 'skills'));

  try {
    if (sub === 'mine') {
      return handleSkillsMineSubcommand(event);
    }

    if (sub === 'list') {
      const catalog = listBundledSkills();
      const filtered = skills ? catalog.filter((s) => skills.includes(s.name)) : catalog;
      const rawText = json ? undefined : filtered.map((s) => `${s.name}: ${s.description}`).join(compact ? ' | ' : '\n');
      return { statusCode: 200, ok: true, exitCode: 0, ...(rawText === undefined ? {} : { rawText }), body: { code: 200, type: 'OK', message: 'Listed bundled skills', data: { skills: filtered } } };
    }

    const targetDirArg = getFlag(event.flags, 'target-dir');
    const harnessArg = getFlag(event.flags, 'harness');
    if (targetDirArg !== undefined && harnessArg !== undefined) {
      return usageErr('Specify either --target-dir or --harness, not both.');
    }

    const dryRun = Boolean(event.flags['dry-run']);
    const check = sub === 'check';

    if (targetDirArg !== undefined) {
      const report = installBundledSkills({
        targetDir: path.resolve(event.cwd, targetDirArg),
        ...(skills === undefined ? {} : { skills }),
        dryRun,
        check,
      });
      const rawText = json ? undefined : formatSingleReport(report, compact);
      if (!report.ok) {
        return { statusCode: 422, ok: false, exitCode: 1, ...(rawText === undefined ? {} : { rawText }), body: { code: 422, type: 'SKILLS_DRIFT', message: 'Bundled skills drift detected.', data: report } };
      }
      return { statusCode: 200, ok: true, exitCode: 0, ...(rawText === undefined ? {} : { rawText }), body: { code: 200, type: 'OK', message: check ? 'Bundled skills up to date' : 'Bundled skills installed', data: report } };
    }

    const homeArg = getFlag(event.flags, 'home');
    const harnesses = harnessArg && harnessArg !== 'all' ? harnessArg.split(',').map((s) => s.trim()).filter(Boolean) : 'all';

    const report = installBundledSkillsForHarnesses({
      harnesses,
      ...(homeArg === undefined ? {} : { homeDir: path.resolve(event.cwd, homeArg) }),
      ...(skills === undefined ? {} : { skills }),
      dryRun,
      check,
    });
    const rawText = json ? undefined : formatMultiReport(report, compact);

    if (!report.ok) {
      return { statusCode: 422, ok: false, exitCode: 1, ...(rawText === undefined ? {} : { rawText }), body: { code: 422, type: 'SKILLS_DRIFT', message: 'Bundled skills drift detected.', data: report } };
    }
    return { statusCode: 200, ok: true, exitCode: 0, ...(rawText === undefined ? {} : { rawText }), body: { code: 200, type: 'OK', message: check ? 'Bundled skills up to date' : 'Bundled skills installed', data: report } };
  } catch (err: unknown) {
    return usageErr(err instanceof Error ? err.message : String(err));
  }
}
