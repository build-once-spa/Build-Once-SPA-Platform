import { PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import type * as TsModule from 'typescript';
import { CONFIG_FILE_CANDIDATES } from './config/loader.ts';
import type { RatchetSnapshot } from './metrics/ratchet.ts';
import { captureRatchetSnapshot, RATCHET_BASELINE_REL_PATH, writeRatchetSnapshot } from './metrics/ratchetSnapshot.ts';

/** Detected repository layout metadata for zero-assumption quickstart generation. */
export interface DetectedRepoProfile {
  readonly rootDir: string; readonly packageName: string | null;
  readonly hasPackageJson: boolean; readonly hasTsConfig: boolean; readonly hasWorkspaces: boolean;
  readonly packagesDir: string | null; readonly sourceRoots: readonly string[]; readonly existingConfigPath: string | null;
}

/** Input options for `runInitQuickstart`. */
export interface InitQuickstartOptions {
  readonly rootDir: string; readonly force?: boolean; readonly dryRun?: boolean; readonly brownfield?: boolean;
}

/** Result emitted by `runInitQuickstart`. */
export interface InitQuickstartResult {
  readonly ok: boolean; readonly created: boolean; readonly skipped: boolean; readonly dryRun: boolean; readonly brownfield: boolean;
  readonly configPath: string; readonly configSource: string;
  readonly ratchetSnapshotPath: string | null; readonly ratchetSnapshot: RatchetSnapshot | null;
  readonly profile: DetectedRepoProfile; readonly nextCommands: readonly string[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isTypeScriptModule = (value: unknown): value is typeof TsModule =>
  typeof value === 'object' && value !== null && 'createSourceFile' in value && typeof value.createSourceFile === 'function';

const loadTypeScript = (): typeof TsModule => {
  try {
    const loaded: unknown = createRequire(import.meta.url)('typescript');
    if (!isTypeScriptModule(loaded)) throw new Error('Loaded "typescript" module does not expose createSourceFile().');
    return loaded;
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`The "typescript" peer dependency is required when running init --brownfield: ${reason}`);
  }
};

const hasWorkspacePackages = (dirPath: string): boolean => {
  if (!fs.existsSync(dirPath) || !fs.statSync(dirPath).isDirectory()) return false;
  return fs.readdirSync(dirPath, { withFileTypes: true }).some(
    (entry) => entry.isDirectory() && fs.existsSync(path.join(dirPath, entry.name, PACKAGE_MANIFEST_FILENAME)),
  );
};

const readPackageMeta = (rootDir: string): { readonly hasPackageJson: boolean; readonly packageName: string | null; readonly hasWorkspaces: boolean } => {
  const pkgPath = path.join(rootDir, PACKAGE_MANIFEST_FILENAME);
  if (!fs.existsSync(pkgPath)) return {
    hasPackageJson: false,
    packageName: null,
    hasWorkspaces: false,
  };
  const parsed: unknown = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  if (!isRecord(parsed)) return { hasPackageJson: true, packageName: null, hasWorkspaces: false };

  const rawName = parsed['name'];
  const packageName = typeof rawName === 'string' && rawName.trim().length > 0 ? rawName.trim() : null;
  const hasWorkspaces = Array.isArray(parsed['workspaces']) || isRecord(parsed['workspaces']);
  return { hasPackageJson: true, packageName, hasWorkspaces };
};

/** Inspects an external repository root without org-specific assumptions. */
export const detectExternalRepoProfile = (rootDir: string): DetectedRepoProfile => {
  const resolvedRoot = path.resolve(rootDir);
  if (!fs.existsSync(resolvedRoot) || !fs.statSync(resolvedRoot).isDirectory()) {
    throw new Error(`Repository root does not exist: ${resolvedRoot}`);
  }
  const pkgMeta = readPackageMeta(resolvedRoot);
  const packagesDir = ['packages', 'apps'].find((dir) => hasWorkspacePackages(path.join(resolvedRoot, dir))) ?? null;
  const sourceRoots = ['src', 'packages', 'apps', 'lib'].filter((dir) => {
    const full = path.join(resolvedRoot, dir);
    return fs.existsSync(full) && fs.statSync(full).isDirectory();
  });
  const existingCandidate = CONFIG_FILE_CANDIDATES.find((candidate) => fs.existsSync(path.join(resolvedRoot, candidate)));

  return {
    rootDir: resolvedRoot, packageName: pkgMeta.packageName, hasPackageJson: pkgMeta.hasPackageJson,
    hasTsConfig: fs.existsSync(path.join(resolvedRoot, 'tsconfig.json')),
    hasWorkspaces: pkgMeta.hasWorkspaces || packagesDir !== null,
    packagesDir, sourceRoots,
    existingConfigPath: existingCandidate ? path.join(resolvedRoot, existingCandidate) : null,
  };
};

/** Renders a minimal, portable `build-once-spa.config.ts` with zero org-specific boilerplate. */
export const renderPortableGovernanceConfig = (
  profile: DetectedRepoProfile,
  options?: { readonly brownfield?: boolean },
): string => {
  const depDepthLine = profile.packagesDir
    ? `      dependencyDepth: { mode: 'warn', packagesDir: '${profile.packagesDir}' },`
    : `      dependencyDepth: { mode: 'off' },`;
  const presetsLine = options?.brownfield ? "  presets: ['rfc-001', 'brownfield']," : "  presets: ['rfc-001'],";
  const lintExtras = options?.brownfield
    ? [
      "    placement: { mode: 'warn', genericBuckets: false },",
      "    structure: { mode: 'audit', directoryLandingReadmes: { enabled: false, mode: 'off' }, spaSrcTopology: { mode: 'off' },",
      depDepthLine,
      '    },',
    ]
    : ['    structure: {', depDepthLine, '    },'];

  return [
    "/** @type {import('@build-once-spa/governance').GovernanceConfig} */",
    'export default {', presetsLine, '  lint: {', "    functions: { mode: 'audit' },", ...lintExtras, '  },', '};', '',
  ].join('\n');
};

/** Initializes a minimal `build-once-spa.config.ts` (and optional brownfield ratchet baseline) for an external TypeScript repository. */
export const runInitQuickstart = (options: InitQuickstartOptions): InitQuickstartResult => {
  const profile = detectExternalRepoProfile(options.rootDir);
  const brownfield = Boolean(options.brownfield);
  const dryRun = Boolean(options.dryRun);
  const configPath = path.join(profile.rootDir, 'build-once-spa.config.ts');
  const configSource = renderPortableGovernanceConfig(profile, { brownfield });

  const nextCommands = brownfield
    ? [
      'npx @build-once-spa/governance lint',
      'npx @build-once-spa/governance topo-analyze --scope .',
      'npx @build-once-spa/governance changed-type-gate --base origin/main',
      `npx @build-once-spa/governance ratchet --baseline ${RATCHET_BASELINE_REL_PATH} --current <current.json>`,
    ]
    : ['npx @build-once-spa/governance lint', 'npx @build-once-spa/governance check-deps'];

  if (profile.existingConfigPath && !options.force) {
    return {
      ok: true, created: false, skipped: true, dryRun, brownfield,
      configPath: profile.existingConfigPath, configSource,
      ratchetSnapshotPath: null, ratchetSnapshot: null, profile, nextCommands,
    };
  }

  const ratchetSnapshot = brownfield ? captureRatchetSnapshot(loadTypeScript(), { rootDir: profile.rootDir, targetSubdir: '.' }) : null;
  const ratchetSnapshotPath = brownfield ? path.join(profile.rootDir, RATCHET_BASELINE_REL_PATH) : null;

  if (!dryRun) {
    fs.writeFileSync(configPath, configSource, 'utf8');
    if (ratchetSnapshot) writeRatchetSnapshot(profile.rootDir, ratchetSnapshot);
  }

  return {
    ok: true, created: !dryRun, skipped: false, dryRun, brownfield,
    configPath, configSource, ratchetSnapshotPath, ratchetSnapshot, profile, nextCommands,
  };
};
