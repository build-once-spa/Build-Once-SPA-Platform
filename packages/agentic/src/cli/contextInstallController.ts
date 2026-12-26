import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  applyContextInstallPlan,
  computeContextInstallDrift,
  resolveHarnessInstallTarget,
  resolveRegistryInstallPath,
  type ContextInstallFileSpec,
  type ContextInstallPlan,
  type ContextInstallRoots,
  type ResolvedAiContextInstallConfig,
} from '../context/index.ts';
import { createErr, createOk } from './contextControllerHelpers.ts';
import type { AgenticCliResponse } from './types.ts';

function isProtectedSettingsPath(targetPath: string): boolean {
  const normalized = targetPath.replace(/\\/g, '/');
  return (
    normalized.endsWith('/.gemini/antigravity-cli/settings.json') ||
    normalized.endsWith('/.gemini/config/config.json')
  );
}

function expandTargetPath(rawPath: string, roots: ContextInstallRoots, defaultBase: string): string {
  if (rawPath === '~' || rawPath.startsWith('~/')) {
    return path.resolve(roots.homeDir, rawPath.slice(2));
  }
  return path.isAbsolute(rawPath) ? path.resolve(rawPath) : path.resolve(defaultBase, rawPath);
}

function buildPlan(
  rootDir: string,
  installCfg: ResolvedAiContextInstallConfig,
  roots: ContextInstallRoots,
): { readonly plan?: ContextInstallPlan; readonly error?: string } {
  const files: ContextInstallFileSpec[] = [];

  for (const spec of installCfg.files) {
    const from = path.resolve(rootDir, spec.from);

    if (spec.harness !== undefined) {
      const target = resolveHarnessInstallTarget(spec.harness, roots);
      const optionalDir = spec.optionalDir ? expandTargetPath(spec.optionalDir, roots, rootDir) : target.optionalDir;
      files.push({ from, to: target.path, ...(optionalDir === undefined ? {} : { optionalDir }) });
      continue;
    }

    if (spec.registryTarget) {
      files.push({ from, to: resolveRegistryInstallPath(roots) });
      continue;
    }

    if (spec.to === undefined) {
      return { error: `aiContext.install.files entry for "${spec.from}" must set harness, registryTarget, or to.` };
    }

    const optionalDir = spec.optionalDir ? expandTargetPath(spec.optionalDir, roots, rootDir) : undefined;
    files.push({
      from,
      to: expandTargetPath(spec.to, roots, roots.workspaceDir),
      ...(optionalDir === undefined ? {} : { optionalDir }),
    });
  }

  const directories = installCfg.directories.map((dir) => ({
    from: path.resolve(rootDir, dir.from),
    to: expandTargetPath(dir.to, roots, roots.workspaceDir),
  }));
  const pointers = installCfg.pointers.map((ptr) => ({
    path: expandTargetPath(ptr.path, roots, roots.workspaceDir),
    content: ptr.content,
  }));

  const protectedTargets = [
    ...files.map((item) => item.to),
    ...pointers.map((item) => item.path),
    ...installCfg.cleanupPaths.map((item) => expandTargetPath(item, roots, roots.workspaceDir)),
  ].filter(isProtectedSettingsPath);

  if (protectedTargets.length > 0) {
    return { error: `Refusing protected CLI settings target: ${protectedTargets[0]}` };
  }

  return { plan: { files, directories, pointers } };
}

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

  const built = buildPlan(rootDir, installCfg, roots);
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
    const cleanupTarget = expandTargetPath(cleanupRel, roots, roots.workspaceDir);
    if (!fs.existsSync(cleanupTarget)) continue;
    cleaned.push(cleanupTarget);
    if (!options.dryRun) fs.rmSync(cleanupTarget, { recursive: true, force: true });
  }

  const prefix = options.dryRun ? '[dry-run] ' : '';
  const summary = `${prefix}install: ${result.written} updated, ${result.skipped} skipped, ${cleaned.length} cleaned`;

  return createOk('Context installed', { ...result, dryRun: options.dryRun, cleaned }, options.text(summary));
}
