import { PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';
import type { PackageJsonFieldCoverage, RepoManifestCompletenessMetrics } from './repoMetricsModel.ts';

const CHECKS_PER_MANIFEST = 8;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const readManifestObject = (pkgDir: string): Record<string, unknown> | null => {
  const pkgPath = path.join(pkgDir, PACKAGE_MANIFEST_FILENAME);
  if (!fs.existsSync(pkgPath)) return null;
  try {
    const parsed: unknown = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    return isRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
};

const hasNonEmptyRecord = (val: unknown): boolean => isRecord(val) && Object.keys(val).length > 0;

const hasNonEmptyField = (val: unknown): boolean =>
  typeof val === 'string' ? val.trim().length > 0 : isRecord(val) && Object.keys(val).length > 0;

/** Discovers root and workspace package directories containing `package.json`. */
export const discoverRepoPackageDirs = (rootDir: string, skipDirs: ReadonlySet<string>): readonly string[] => {
  const resolvedRoot = path.resolve(rootDir);
  const dirs: string[] = [];
  const seen = new Set<string>();
  const addIfPkg = (dir: string): void => {
    const abs = path.resolve(dir);
    if (!seen.has(abs) && fs.existsSync(path.join(abs, PACKAGE_MANIFEST_FILENAME))) {
      seen.add(abs);
      dirs.push(abs);
    }
  };

  addIfPkg(resolvedRoot);
  for (const container of ['packages', 'apps']) {
    const containerDir = path.join(resolvedRoot, container);
    if (!fs.existsSync(containerDir) || !fs.statSync(containerDir).isDirectory()) continue;
    const entries = fs.readdirSync(containerDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if ((entry.isDirectory() || entry.isSymbolicLink()) && !skipDirs.has(entry.name)) {
        addIfPkg(path.join(containerDir, entry.name));
      }
    }
  }
  return dirs;
};

const recordManifestHits = (pkg: Record<string, unknown>, hits: Record<keyof PackageJsonFieldCoverage, number>): void => {
  if (pkg['type'] === 'module') hits.typeModule += 1;
  if (typeof pkg['sideEffects'] === 'boolean' || Array.isArray(pkg['sideEffects'])) hits.sideEffects += 1;

  const exp = pkg['exports'];
  if (isRecord(exp) && Object.prototype.hasOwnProperty.call(exp, './package.json')) hits.packageJsonExport += 1;
  if (hasNonEmptyRecord(pkg['engines']) || hasNonEmptyRecord(pkg['devEngines'])) hits.engines += 1;

  const pm = pkg['packageManager'];
  if (typeof pm === 'string' && pm.trim().length > 0) hits.packageManager += 1;
  if (hasNonEmptyField(pkg['repository'])) hits.repository += 1;

  const hp = pkg['homepage'];
  if (typeof hp === 'string' && hp.trim().length > 0) hits.homepage += 1;
  if (hasNonEmptyField(pkg['bugs'])) hits.bugs += 1;
};

/** Evaluates `package.json` metadata completeness across root and workspace package manifests. */
export const collectPackageMetadataCompleteness = (
  pkgDirs: readonly string[],
): RepoManifestCompletenessMetrics => {
  const hits: Record<keyof PackageJsonFieldCoverage, number> = {
    typeModule: 0, sideEffects: 0, packageJsonExport: 0, engines: 0,
    packageManager: 0, repository: 0, homepage: 0, bugs: 0,
  };
  let manifestsScanned = 0;

  for (const dir of pkgDirs) {
    const pkg = readManifestObject(dir);
    if (!pkg) continue;
    manifestsScanned += 1;
    recordManifestHits(pkg, hits);
  }

  const passedChecks = Object.values(hits).reduce((sum, n) => sum + n, 0);
  const totalChecks = manifestsScanned * CHECKS_PER_MANIFEST;
  const completenessRatio = totalChecks === 0 ? 0 : Number((passedChecks / totalChecks).toFixed(4));

  return {
    manifestsScanned,
    passedChecks,
    totalChecks,
    completenessRatio,
    fieldHits: hits,
  };
};
