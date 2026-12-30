import fs from 'node:fs';
import path from 'node:path';
import { CONFIG_FILE_CANDIDATES } from './config/loader.ts';

/** Detected repository layout metadata for zero-assumption quickstart generation. */
export interface DetectedRepoProfile {
  readonly rootDir: string;
  readonly packageName: string | null;
  readonly hasPackageJson: boolean;
  readonly hasTsConfig: boolean;
  readonly hasWorkspaces: boolean;
  readonly packagesDir: string | null;
  readonly sourceRoots: readonly string[];
  readonly existingConfigPath: string | null;
}

/** Input options for `runInitQuickstart`. */
export interface InitQuickstartOptions {
  readonly rootDir: string;
  readonly force?: boolean;
  readonly dryRun?: boolean;
}

/** Result emitted by `runInitQuickstart`. */
export interface InitQuickstartResult {
  readonly ok: boolean;
  readonly created: boolean;
  readonly skipped: boolean;
  readonly dryRun: boolean;
  readonly configPath: string;
  readonly configSource: string;
  readonly profile: DetectedRepoProfile;
  readonly nextCommands: readonly string[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const hasWorkspacePackages = (dirPath: string): boolean => {
  if (!fs.existsSync(dirPath) || !fs.statSync(dirPath).isDirectory()) return false;
  return fs.readdirSync(dirPath, { withFileTypes: true }).some(
    (entry) => entry.isDirectory() && fs.existsSync(path.join(dirPath, entry.name, 'package.json')),
  );
};

const readPackageMeta = (rootDir: string): {
  readonly hasPackageJson: boolean;
  readonly packageName: string | null;
  readonly hasWorkspaces: boolean;
} => {
  const pkgPath = path.join(rootDir, 'package.json');
  if (!fs.existsSync(pkgPath)) {
    return { hasPackageJson: false, packageName: null, hasWorkspaces: false };
  }

  const parsed: unknown = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  if (!isRecord(parsed)) {
    return { hasPackageJson: true, packageName: null, hasWorkspaces: false };
  }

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

  const existingCandidate = CONFIG_FILE_CANDIDATES.find((candidate) =>
    fs.existsSync(path.join(resolvedRoot, candidate)),
  );

  return {
    rootDir: resolvedRoot,
    packageName: pkgMeta.packageName,
    hasPackageJson: pkgMeta.hasPackageJson,
    hasTsConfig: fs.existsSync(path.join(resolvedRoot, 'tsconfig.json')),
    hasWorkspaces: pkgMeta.hasWorkspaces || packagesDir !== null,
    packagesDir,
    sourceRoots,
    existingConfigPath: existingCandidate ? path.join(resolvedRoot, existingCandidate) : null,
  };
};

/** Renders a minimal, portable `build-once-spa.config.ts` with zero org-specific boilerplate. */
export const renderPortableGovernanceConfig = (profile: DetectedRepoProfile): string => {
  const depDepthLine = profile.packagesDir
    ? `      dependencyDepth: { mode: 'warn', packagesDir: '${profile.packagesDir}' },`
    : `      dependencyDepth: { mode: 'off' },`;

  return [
    "/** @type {import('@build-once-spa/governance').GovernanceConfig} */",
    'export default {',
    "  presets: ['rfc-001'],",
    '  lint: {',
    "    functions: { mode: 'audit' },",
    '    structure: {',
    depDepthLine,
    '    },',
    '  },',
    '};',
    '',
  ].join('\n');
};

/** Initializes a minimal `build-once-spa.config.ts` for an external TypeScript repository. */
export const runInitQuickstart = (options: InitQuickstartOptions): InitQuickstartResult => {
  const profile = detectExternalRepoProfile(options.rootDir);
  const configPath = path.join(profile.rootDir, 'build-once-spa.config.ts');
  const configSource = renderPortableGovernanceConfig(profile);
  const nextCommands = ['npx @build-once-spa/governance lint', 'npx @build-once-spa/governance check-deps'];

  if (profile.existingConfigPath && !options.force) {
    return {
      ok: true, created: false, skipped: true, dryRun: Boolean(options.dryRun),
      configPath: profile.existingConfigPath, configSource, profile, nextCommands,
    };
  }

  if (!options.dryRun) fs.writeFileSync(configPath, configSource, 'utf8');

  return {
    ok: true, created: !options.dryRun, skipped: false, dryRun: Boolean(options.dryRun),
    configPath, configSource, profile, nextCommands,
  };
};
