import { PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';
import type {
  RepoAiContextExtendedMetrics,
  RepoDxLatencyExtendedMetrics,
  RepoRuntimeBudgetsExtendedMetrics,
  RepoTestHealthExtendedMetrics,
  TimedCommandResult,
} from './repoExtendedMetricsModel.ts';
import type { RepoBundleSpaceMetrics } from './repoMetricsModel.ts';

const DEFAULT_SMART_TV_CAP_KB = 45;
const DEFAULT_CONTAINER_EAGER_CAP_KB = 55;
const BYTES_PER_EST_TOKEN = 4;

const readJsonObject = (filePath: string): Record<string, unknown> | null => {
  if (!fs.existsSync(filePath)) return null;
  try {
    const parsed: unknown = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return null;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(parsed)) out[k] = v;
    return out;
  } catch {
    return null;
  }
};

const readPackageScripts = (absRoot: string): Readonly<Record<string, string>> => {
  const pkg = readJsonObject(path.join(absRoot, PACKAGE_MANIFEST_FILENAME));
  const rawScripts = pkg?.['scripts'];
  if (typeof rawScripts !== 'object' || rawScripts === null || Array.isArray(rawScripts)) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawScripts)) {
    if (typeof v === 'string') out[k] = v;
  }
  return out;
};

const pickFirstScript = (scripts: Readonly<Record<string, string>>, candidates: readonly string[]): string | null => {
  for (const name of candidates) {
    if (scripts[name] !== undefined) return name;
  }
  return null;
};

const collectDxExtended = (
  scripts: Readonly<Record<string, string>>,
  commands: readonly TimedCommandResult[],
): RepoDxLatencyExtendedMetrics => ({
  availableScripts: {
    typecheck: pickFirstScript(scripts, ['typecheck', 'typecheck:only']),
    build: pickFirstScript(scripts, ['build:packages', 'build:lib', 'build']),
    test: pickFirstScript(scripts, ['test:unit', 'test:run', 'test']),
  },
  timedCommandCount: commands.length,
  totalDurationMs: commands.reduce((sum, c) => sum + c.durationMs, 0),
});

const collectRuntimeBudgetsExtended = (
  absRoot: string,
  scripts: Readonly<Record<string, string>>,
  bundleSpace: RepoBundleSpaceMetrics,
): RepoRuntimeBudgetsExtendedMetrics => {
  const distLib = bundleSpace.distDirs.find((d) => d.path === 'dist-lib' || d.path.endsWith('/dist-lib'));
  const distLibGzipKb = distLib ? Number((distLib.gzipBytes / 1024).toFixed(2)) : null;

  const manifest = readJsonObject(path.join(absRoot, 'dist', 'bundle-manifest.json'));
  const rawEager = manifest?.['eagerGzipKb'];
  const containerEagerGzipKb = typeof rawEager === 'number' && Number.isFinite(rawEager) ? rawEager : null;

  return {
    hasBenchTvScript: scripts['bench:tv:run'] !== undefined || scripts['bench:tv'] !== undefined,
    hasBenchContainerScript: scripts['bench:container:run'] !== undefined,
    distLibGzipKb,
    smartTvCapKb: DEFAULT_SMART_TV_CAP_KB,
    distLibUnderSmartTvCap: distLibGzipKb === null ? null : distLibGzipKb <= DEFAULT_SMART_TV_CAP_KB,
    containerEagerGzipKb,
    containerEagerCapKb: DEFAULT_CONTAINER_EAGER_CAP_KB,
  };
};

const collectTestHealthExtended = (absRoot: string, allTsFiles: readonly string[]): RepoTestHealthExtendedMetrics => {
  const testFileCount = allTsFiles.filter(
    (f) => f.endsWith('.test.ts') || f.endsWith('.spec.ts') || f.includes('__tests__'),
  ).length;

  const summary = readJsonObject(path.join(absRoot, 'coverage', 'coverage-summary.json'));
  const totalObj = summary?.['total'];
  const readPct = (metric: string): number | null => {
    if (typeof totalObj !== 'object' || totalObj === null || Array.isArray(totalObj)) return null;
    const entry = Object.entries(totalObj).find(([k]) => k === metric)?.[1];
    if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) return null;
    const pct = Object.entries(entry).find(([k]) => k === 'pct')?.[1];
    return typeof pct === 'number' && Number.isFinite(pct) ? pct : null;
  };

  return {
    testFileCount,
    coverageLinesPct: readPct('lines'),
    coverageBranchesPct: readPct('branches'),
    coverageFuncsPct: readPct('functions'),
  };
};

const collectAiContextExtended = (absRoot: string): RepoAiContextExtendedMetrics => {
  const agentsPath = path.join(absRoot, 'AGENTS.md');
  const geminiPath = path.join(absRoot, 'GEMINI.md');
  const agentsBytes = fs.existsSync(agentsPath) ? fs.statSync(agentsPath).size : 0;
  const geminiBytes = fs.existsSync(geminiPath) ? fs.statSync(geminiPath).size : 0;

  return {
    hasAiDir: fs.existsSync(path.join(absRoot, '.ai')),
    agentsMdBytes: agentsBytes,
    geminiMdBytes: geminiBytes,
    agentsEstTokens: Math.ceil(agentsBytes / BYTES_PER_EST_TOKEN),
  };
};

/** Collects environment-derived extended metrics (DX scripts, budgets, test health, AI context). */
export const collectRepoExtendedEnv = (
  absRoot: string,
  allTsFiles: readonly string[],
  bundleSpace: RepoBundleSpaceMetrics,
  commands: readonly TimedCommandResult[],
): {
  readonly dxLatency: RepoDxLatencyExtendedMetrics;
  readonly runtimeBudgets: RepoRuntimeBudgetsExtendedMetrics;
  readonly testHealth: RepoTestHealthExtendedMetrics;
  readonly aiContext: RepoAiContextExtendedMetrics;
} => {
  const scripts = readPackageScripts(absRoot);
  return {
    dxLatency: collectDxExtended(scripts, commands),
    runtimeBudgets: collectRuntimeBudgetsExtended(absRoot, scripts, bundleSpace),
    testHealth: collectTestHealthExtended(absRoot, allTsFiles),
    aiContext: collectAiContextExtended(absRoot),
  };
};
