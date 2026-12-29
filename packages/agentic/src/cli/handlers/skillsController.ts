import path from 'node:path';
import { ProtectedHarnessSettingsError } from '#agentic/harnessConfig/protectedBoundary';
import { createSkillRegistry } from '#agentic/skills/skillRegistry';
import { bootstrapSkillStore, exposeSkills, runSkillsDoctor, syncSkills } from '#agentic/skills/skillSyncEngine';
import type { SkillExposeReport } from '#agentic/skills/types';
import type { AgenticCliEvent, AgenticCliFlags, AgenticCliResponse } from '../types.ts';
import { handleSkillsMineSubcommand } from './skillsMineHelper.ts';

const SUBCOMMANDS = ['list', 'doctor', 'sync', 'bootstrap', 'expose', 'mine', 'install', 'check'] as const;

const getFlag = (flags: AgenticCliFlags, key: string): string | undefined => {
  const value = flags[key];
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
};

const usageErr = (message: string): AgenticCliResponse => {
  return { statusCode: 400, ok: false, exitCode: 2, body: { code: 400, type: 'USAGE_ERROR', message } };
};

const parseSkillsCsv = (raw?: string): readonly string[] | undefined => {
  if (raw === undefined) return undefined;
  const items = raw.split(',').map((s) => s.trim()).filter(Boolean);
  return items.length > 0 ? items : undefined;
};

const formatExposeReport = (r: SkillExposeReport, compact: boolean): string =>
  r.targets.map((t) => `${t.harness} (${t.scope}/${t.mode}): ok=${t.ok} exposed=${t.exposed.length} upToDate=${t.upToDate.length} drifted=${t.drifted.length} pruned=${t.pruned.length} skipped=${t.skipped.length}`).join(compact ? ' | ' : '\n');

/** Handles `build-once-agentic skills <list|doctor|sync|bootstrap|expose|mine> [flags]`. */
export const handleAgenticSkills = async (event: AgenticCliEvent): Promise<AgenticCliResponse> => {
  const sub = event.args?.[0];
  if (!sub || !SUBCOMMANDS.some((item) => item === sub)) return usageErr('Usage: build-once-agentic skills <list|doctor|sync|bootstrap|expose|mine> [flags]');
  if (sub === 'mine') return handleSkillsMineSubcommand(event);
  const [json, compact, dryRun, rootArg, homeArg, storeArg] = [Boolean(event.flags['json']), Boolean(event.flags['compact']), Boolean(event.flags['dry-run']), getFlag(event.flags, 'root'), getFlag(event.flags, 'home'), getFlag(event.flags, 'store-dir')];
  const [rootDir, homeDir, storeDir, fromDirs, skills] = [rootArg ? path.resolve(event.cwd, rootArg) : event.cwd, homeArg ? path.resolve(event.cwd, homeArg) : undefined, storeArg ? path.resolve(event.cwd, storeArg) : undefined, parseSkillsCsv(getFlag(event.flags, 'from')), parseSkillsCsv(getFlag(event.flags, 'skills'))];

  const regOpts = { rootDir, ...(homeDir ? { homeDir } : {}), ...(storeDir ? { storeDir } : {}), ...(fromDirs ? { fromDirs } : {}) };
  try {
    const reply = (ok: boolean, code: number, exitCode: number, type: string, message: string, data: unknown, text?: string): AgenticCliResponse => ({ statusCode: code, ok, exitCode, ...(json || text === undefined ? {} : { rawText: text }), body: { code, type, message, data } });

    if (sub === 'list') { const found = createSkillRegistry(regOpts).list(skills); return reply(true, 200, 0, 'OK', 'Listed discovered skills', { skills: found }, found.map((s) => `${s.name} [${s.sourceKind}]: ${s.description}`).join(compact ? ' | ' : '\n')); }
    if (sub === 'doctor') { const r = runSkillsDoctor({ ...regOpts, strict: Boolean(event.flags['strict']) }); return reply(r.ok, r.ok ? 200 : 422, r.ok ? 0 : 1, r.ok ? 'OK' : 'SKILLS_DOCTOR_FAILED', r.ok ? 'Skills doctor passed' : 'Skills doctor reported issues', r, `skills doctor: ok=${r.ok} discovered=${r.discoveredCount} compatible=${r.compatibleCount} issues=${r.issues.length}`); }
    const [scopeRaw, modeRaw, targetDirArg, harnessRaw] = [getFlag(event.flags, 'scope') ?? 'user', getFlag(event.flags, 'mode') ?? 'copy', getFlag(event.flags, 'target-dir'), getFlag(event.flags, 'harnesses') ?? getFlag(event.flags, 'harness')];

    if (scopeRaw !== 'user' && scopeRaw !== 'project') return usageErr(`Invalid --scope "${scopeRaw}". Expected "user" or "project".`);
    if (modeRaw !== 'copy' && modeRaw !== 'symlink') return usageErr(`Invalid --mode "${modeRaw}". Expected "copy" or "symlink".`);
    if (targetDirArg !== undefined && harnessRaw !== undefined) return usageErr('Specify either --target-dir or --harnesses/--harness, not both.');
    const [scope, mode] = [scopeRaw === 'project' ? ('project' as const) : ('user' as const), modeRaw === 'symlink' ? ('symlink' as const) : ('copy' as const)];
    const [harnesses, registry, packages] = [harnessRaw && harnessRaw !== 'all' ? parseSkillsCsv(harnessRaw) ?? ('all' as const) : ('all' as const), getFlag(event.flags, 'registry'), parseSkillsCsv(getFlag(event.flags, 'packages'))];

    if (sub === 'bootstrap') {
      const boot = bootstrapSkillStore({ ...(storeDir ? { storeDir } : {}), ...(homeDir ? { homeDir } : {}), ...(registry ? { registry } : {}), ...(packages ? { packages } : {}), dryRun });
      const expose = boot.ok && harnessRaw !== undefined ? exposeSkills({ ...regOpts, harnesses, scope, mode, dryRun }) : undefined;
      const ok = boot.ok && (expose?.ok ?? true);
      return reply(ok, ok ? 200 : 422, ok ? 0 : 1, ok ? 'OK' : 'SKILLS_BOOTSTRAP_FAILED', ok ? 'Skill store bootstrapped' : 'Skill store bootstrap failed', { bootstrap: boot, ...(expose ? { expose } : {}) }, `skills bootstrap: ok=${ok} store=${boot.storeDir} packages=${boot.packages.join(',')}`);
    }
    const check = sub === 'check' || Boolean(event.flags['check']);
    const common = { ...regOpts, projectDir: rootDir, scope, mode, prune: Boolean(event.flags['prune']), dryRun, check, ...(skills ? { skills } : {}), ...(targetDirArg ? { targetDir: path.resolve(event.cwd, targetDirArg) } : { harnesses }) };
    if (sub === 'sync') { const res = syncSkills({ ...common, installDefaults: Boolean(event.flags['install-defaults']), ...(registry ? { registryUrl: registry } : {}), ...(packages ? { packages } : {}) }); return reply(res.ok, res.ok ? 200 : 422, res.ok ? 0 : 1, res.ok ? 'OK' : 'SKILLS_DRIFT', res.ok ? 'Skills synced' : 'Skills sync failed or drifted', res, formatExposeReport(res.expose, compact)); }
    const report = exposeSkills(common);
    return reply(report.ok, report.ok ? 200 : 422, report.ok ? 0 : 1, report.ok ? 'OK' : 'SKILLS_DRIFT', check ? (report.ok ? 'Skills up to date' : 'Skills drift detected') : 'Skills exposed', report, formatExposeReport(report, compact));
  } catch (err: unknown) {
    if (err instanceof ProtectedHarnessSettingsError) return { statusCode: 403, ok: false, exitCode: 3, body: { code: 403, type: 'PROTECTED_HARNESS_SETTINGS', message: err.message } };
    return usageErr(err instanceof Error ? err.message : String(err));
  }
};
