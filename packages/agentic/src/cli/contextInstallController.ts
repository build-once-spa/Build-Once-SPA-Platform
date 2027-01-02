import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { applyContextInstallPlan, computeContextInstallDrift } from '@build-once-spa/governance/context';
import { syncSkills } from '#agentic/skills/skillSyncEngine';
import type { ContextInstallRoots, ResolvedAiContextInstallConfig } from '../context/types.ts';
import {
  CLI_FILTER_SCOPES,
  createErr,
  createOk,
  getOptionalFlag,
  isCliFilterScope,
} from './contextControllerHelpers.ts';
import { buildContextInstallPlan, expandInstallTargetPath } from './helpers/contextInstallPlan.ts';
import { AGENTIC_CLI_FLAGS } from './constants/cliFlags.ts';
import type { AgenticCliEvent, AgenticCliResponse } from './types.ts';

/** Delegates `--skills` sync flags from `context sync|install` to the 3-layer skills engine. */
export const delegateContextSkillsSync = (event: AgenticCliEvent, rootDir: string, options: { readonly dryRun: boolean; readonly check?: boolean }) => {
  const skillsFlag = event.flags[AGENTIC_CLI_FLAGS.SKILLS];
  const homeArg = getOptionalFlag(event.flags, AGENTIC_CLI_FLAGS.HOME);
  const scope = event.flags[AGENTIC_CLI_FLAGS.SCOPE] === 'project' ? ('project' as const) : ('user' as const);

  const hRaw = getOptionalFlag(event.flags, AGENTIC_CLI_FLAGS.HARNESSES) ?? getOptionalFlag(event.flags, AGENTIC_CLI_FLAGS.HARNESS);
  const harnesses = hRaw && !isCliFilterScope(hRaw) ? hRaw.split(',').map((s) => s.trim()).filter(Boolean) : CLI_FILTER_SCOPES.ALL;
  const skills = typeof skillsFlag === 'string' ? skillsFlag.split(',').map((s) => s.trim()).filter(Boolean) : undefined;

  return syncSkills({
    rootDir,
    projectDir: rootDir,
    scope,
    harnesses,
    dryRun: options.dryRun,
    check: Boolean(options.check),
    ...(homeArg ? { homeDir: path.resolve(event.cwd, homeArg) } : {}),
    ...(skills?.length ? { skills } : {}),
  });
};

const formatCheckText = (missingSources: readonly string[], drift: readonly { kind: string; path: string }[]): string => {
  if (missingSources.length === 0 && drift.length === 0) return 'PASS context install --check: 0 drift';
  return [
    ...missingSources.map((src) => `FAIL canonical-source-missing: ${src}`),
    ...drift.map((item) => `FAIL ${item.kind}: ${item.path}`),
  ].join('\n');
};

/** Handles `build-once-agentic context install [--check|--dry-run]` declaratively over `contextInstall`. */
export const handleContextInstallCommand = (
  rootDir: string,
  installCfg: ResolvedAiContextInstallConfig | null,
  options: { readonly check: boolean; readonly dryRun: boolean; readonly text: (v: string) => string | undefined; readonly skills?: string | boolean; readonly harnesses?: string; readonly scope?: string },
): AgenticCliResponse => {
  const hasCfg = installCfg !== null && (installCfg.files.length > 0 || installCfg.directories.length > 0 || installCfg.pointers.length > 0 || installCfg.cleanupPaths.length > 0);
  if (!hasCfg && options.skills) {
    const scope = options.scope === 'project' ? 'project' : 'user';
    const harnesses = options.harnesses && !isCliFilterScope(options.harnesses) ? options.harnesses.split(',').map((s) => s.trim()).filter(Boolean) : CLI_FILTER_SCOPES.ALL;
    const skills = typeof options.skills === 'string' ? options.skills.split(',').map((s) => s.trim()).filter(Boolean) : undefined;

    const res = syncSkills({
      rootDir,
      projectDir: rootDir,
      scope,
      harnesses,
      ...(skills ? { skills } : {}),
      dryRun: options.dryRun,
      check: options.check,
    });

    return res.ok ? createOk('Context skills synced', res, options.text(`skills sync: ok=${res.ok}`)) : createErr('Context skills drift detected', HTTP_STATUS.UNPROCESSABLE_ENTITY, 1, res);
  }
  if (!hasCfg || installCfg === null) {
    return createErr('aiContext.install not configured; add files, directories, pointers, or cleanupPaths.', HTTP_STATUS.BAD_REQUEST, 2);
  }

  const roots: ContextInstallRoots = {
    homeDir: installCfg.homeDir ? path.resolve(rootDir, installCfg.homeDir) : os.homedir(),
    workspaceDir: installCfg.workspaceDir ? path.resolve(rootDir, installCfg.workspaceDir) : path.dirname(rootDir),
  };

  const built = buildContextInstallPlan(rootDir, installCfg, roots);
  if (built.error || !built.plan) return createErr(built.error ?? 'Invalid aiContext.install configuration.', HTTP_STATUS.BAD_REQUEST, 2);

  const missingSources = installCfg.requiredSources
    .map((rel) => path.resolve(rootDir, rel))
    .filter((abs) => !fs.existsSync(abs));

  if (options.check) {
    const report = computeContextInstallDrift(built.plan);
    const ok = missingSources.length === 0 && report.ok;
    const raw = options.text(formatCheckText(missingSources, report.drift));
    const payload = { ...report, ok, missingSources };

    if (ok) return createOk('Installed context up to date', payload, raw);
    const failure = createErr('Installed context drift detected', HTTP_STATUS.UNPROCESSABLE_ENTITY, 1, payload);
    return raw === undefined ? failure : { ...failure, rawText: raw };
  }

  if (missingSources.length > 0) {
    return createErr(`Missing required source file: ${missingSources[0]}`, HTTP_STATUS.UNPROCESSABLE_ENTITY, 1, { missingSources });
  }

  const result = applyContextInstallPlan(built.plan, { dryRun: options.dryRun });
  const cleaned: string[] = [];

  for (const cleanupRel of installCfg.cleanupPaths) {
    const cleanupTarget = expandInstallTargetPath(cleanupRel, roots, roots.workspaceDir);
    if (!fs.existsSync(cleanupTarget)) continue;
    cleaned.push(cleanupTarget);
    if (!options.dryRun) fs.rmSync(cleanupTarget, { recursive: true, force: true });
  }

  const prefix = options.dryRun ? '[dry-run] ' : '';
  const summary = `${prefix}install: ${result.written} updated, ${result.skipped} skipped, ${cleaned.length} cleaned`;

  return createOk('Context installed', {
    ...result,
    dryRun: options.dryRun,
    cleaned,
  }, options.text(summary));
};
