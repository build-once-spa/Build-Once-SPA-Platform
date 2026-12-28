import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { applyContextInstallPlan, computeContextInstallDrift } from '@build-once-spa/governance/context';
import type { ContextInstallRoots, ResolvedAiContextInstallConfig } from '../context/types.ts';
import { createErr, createOk } from './contextControllerHelpers.ts';
import { buildContextInstallPlan, expandInstallTargetPath } from './helpers/contextInstallPlan.ts';
import type { AgenticCliResponse } from './types.ts';

function formatCheckText(missingSources: readonly string[], drift: readonly { kind: string; path: string }[]): string {
  if (missingSources.length === 0 && drift.length === 0) return 'PASS context install --check: 0 drift';
  return [
    ...missingSources.map((src) => `FAIL canonical-source-missing: ${src}`),
    ...drift.map((item) => `FAIL ${item.kind}: ${item.path}`),
  ].join('\n');
}

/** Handles `build-once-agentic context install [--check|--dry-run]` declaratively over `contextInstall`. */
export function handleContextInstallCommand(
  rootDir: string,
  installCfg: ResolvedAiContextInstallConfig | null,
  options: { readonly check: boolean; readonly dryRun: boolean; readonly text: (v: string) => string | undefined },
): AgenticCliResponse {
  if (
    installCfg === null ||
    (installCfg.files.length === 0 &&
      installCfg.directories.length === 0 &&
      installCfg.pointers.length === 0 &&
      installCfg.cleanupPaths.length === 0)
  ) {
    return createErr('aiContext.install not configured; add files, directories, pointers, or cleanupPaths.', 400, 2);
  }

  const roots: ContextInstallRoots = {
    homeDir: installCfg.homeDir ? path.resolve(rootDir, installCfg.homeDir) : os.homedir(),
    workspaceDir: installCfg.workspaceDir ? path.resolve(rootDir, installCfg.workspaceDir) : path.dirname(rootDir),
  };

  const built = buildContextInstallPlan(rootDir, installCfg, roots);
  if (built.error || !built.plan) return createErr(built.error ?? 'Invalid aiContext.install configuration.', 400, 2);

  const missingSources = installCfg.requiredSources
    .map((rel) => path.resolve(rootDir, rel))
    .filter((abs) => !fs.existsSync(abs));

  if (options.check) {
    const report = computeContextInstallDrift(built.plan);
    const ok = missingSources.length === 0 && report.ok;
    const raw = options.text(formatCheckText(missingSources, report.drift));
    const payload = { ...report, ok, missingSources };

    if (ok) return createOk('Installed context up to date', payload, raw);
    const failure = createErr('Installed context drift detected', 422, 1, payload);
    return raw === undefined ? failure : { ...failure, rawText: raw };
  }

  if (missingSources.length > 0) {
    return createErr(`Missing required source file: ${missingSources[0]}`, 422, 1, { missingSources });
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

  return createOk('Context installed', { ...result, dryRun: options.dryRun, cleaned }, options.text(summary));
}
