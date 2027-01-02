import { PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';
import { satisfiesSimpleRange } from './semverRange.ts';
import type { LockfileParityFinding, LockfileParityReport } from './types.ts';

const isRecord = (val: unknown): val is Record<string, unknown> =>
  typeof val === 'object' && val !== null && !Array.isArray(val);

const readJsonRecord = (filePath: string): Record<string, unknown> | null => {
  if (!fs.existsSync(filePath)) return null;
  try {
    const parsed: unknown = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return isRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
};

const collectStringEntries = (val: unknown): readonly (readonly [string, string])[] => {
  if (!isRecord(val)) return [];
  const out: [string, string][] = [];

  for (const [k, v] of Object.entries(val)) {
    if (typeof v === 'string') out.push([k, v]);
  }
  return out;
};

const collectWorkspaceDirs = (packagesVal: Record<string, unknown>): { workspaceNames: Set<string>; manifestDirs: string[] } => {
  const workspaceNames = new Set<string>();
  const manifestDirs = ['.'];

  for (const [pkgKey, entry] of Object.entries(packagesVal)) {
    if (pkgKey !== '' && !pkgKey.includes('node_modules') && isRecord(entry)) {
      if (typeof entry['name'] === 'string') workspaceNames.add(entry['name']);
      manifestDirs.push(pkgKey);
    }
  }
  return { workspaceNames, manifestDirs };
};

const checkDependencyInLock = (
  packagesVal: Record<string, unknown>,
  relDir: string,
  pkgRelPath: string,
  depName: string,
  range: string,
): LockfileParityFinding | null => {
  const nestedEntry = relDir === '.' ? undefined : packagesVal[`${relDir}/node_modules/${depName}`];
  const lockEntry = isRecord(nestedEntry) ? nestedEntry : packagesVal[`node_modules/${depName}`];
  const lockedVer = isRecord(lockEntry) && typeof lockEntry['version'] === 'string' ? lockEntry['version'] : null;

  if (!lockedVer) {
    return {
      packageJsonPath: pkgRelPath,
      dependencyName: depName,
      declaredRange: range,
      lockedVersion: null,
      reason: 'missing-in-lockfile',
    };
  }
  if (!satisfiesSimpleRange(lockedVer, range)) {
    return {
      packageJsonPath: pkgRelPath,
      dependencyName: depName,
      declaredRange: range,
      lockedVersion: lockedVer,
      reason: 'range-mismatch',
    };
  }
  return null;
};

/** Checks offline parity between workspace `package.json` manifests and `package-lock.json`. */
export const checkOfflineLockfileParity = (rootDir: string): LockfileParityReport => {
  const lockfilePath = path.join(rootDir, 'package-lock.json');
  const lockJson = readJsonRecord(lockfilePath);
  const packagesVal = lockJson?.['packages'];

  if (!isRecord(packagesVal)) {
    const invalidFinding: LockfileParityFinding = {
      packageJsonPath: 'package-lock.json',
      dependencyName: '*',
      declaredRange: '*',
      lockedVersion: null,
      reason: 'invalid-lockfile',
    };
    return {
      ok: false,
      lockfilePath,
      checkedPackages: 0,
      checkedDependencies: 0,
      findings: [invalidFinding],
    };
  }

  const { workspaceNames, manifestDirs } = collectWorkspaceDirs(packagesVal);
  const findings: LockfileParityFinding[] = [];
  let checkedPackages = 0;
  let checkedDependencies = 0;

  for (const relDir of manifestDirs) {
    const pkgRelPath = relDir === '.' ? PACKAGE_MANIFEST_FILENAME : `${relDir}/package.json`;
    const manifest = readJsonRecord(path.join(rootDir, pkgRelPath));
    if (!manifest) continue;

    checkedPackages += 1;
    const deps = [...collectStringEntries(manifest['dependencies']), ...collectStringEntries(manifest['devDependencies'])];

    for (const [depName, range] of deps) {
      if (workspaceNames.has(depName) || range.startsWith('workspace:')) continue;
      checkedDependencies += 1;
      const finding = checkDependencyInLock(packagesVal, relDir, pkgRelPath, depName, range);
      if (finding) findings.push(finding);
    }
  }

  return {
    ok: findings.length === 0,
    lockfilePath,
    checkedPackages,
    checkedDependencies,
    findings,
  };
};
