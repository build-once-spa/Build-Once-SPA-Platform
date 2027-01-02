import { PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
import { INVARIANT_RATCHET_MODE } from '@build-once-spa/contracts/governance';
import fs from 'node:fs';
import path from 'node:path';
import type { ResolvedLintPlacementConfig } from '#config/types/lintPolicy.ts';
import { readJsonMap } from '#lint/encapsulation/specifierHelpers.ts';
import { discoverPlacementPackages, findOwningPlacementPackage, isExemptPlacementPath } from './packageDiscovery.ts';
import type { PlacementCheckResult, PlacementPackageContext } from './types.ts';

const RULE_ID = 'RFC-001-PLACEMENT-COHESION';
const SKIP_DIRS = new Set([
  '.git',
  'node_modules',
  'dist',
  'dist-lib',
  'dist-legacy',
  'dist-packages',
  'dist-workbench',
  'coverage',
  'cdk.out',
  '__tests__',
  '__fixtures__',
]);

const isOwnedSkillsBucket = (dirPath: string, owner: PlacementPackageContext | undefined, hasWorkspacePkgs: boolean): boolean => {
  if (!owner || (hasWorkspacePkgs && owner.relDir === '.')) return false;
  return fs.existsSync(path.join(dirPath, 'manifest.json')) || (readJsonMap(path.join(owner.dir, PACKAGE_MANIFEST_FILENAME))?.has('agentskills') ?? false);
};

const scanBucketDirs = (dir: string, resolvedRoot: string, bucketSet: ReadonlySet<string>, policy: ResolvedLintPlacementConfig, packages: readonly PlacementPackageContext[], hasWorkspacePkgs: boolean, hits: string[]): void => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (!entry.isDirectory() || SKIP_DIRS.has(entry.name) || entry.name.startsWith('.')) continue;

    const full = path.join(dir, entry.name);
    const rel = path.relative(resolvedRoot, full).replace(/\\/g, '/');
    const name = entry.name.toLowerCase();

    if (bucketSet.has(name) && !fs.existsSync(path.join(full, PACKAGE_MANIFEST_FILENAME))) {
      const owner = findOwningPlacementPackage(full, packages);
      const pkgRel = owner ? path.relative(owner.dir, full).replace(/\\/g, '/') : rel;
      if (!isExemptPlacementPath(`${pkgRel}/`, policy.exemptSubdirs) && !isExemptPlacementPath(`${rel}/`, policy.exemptSubdirs)) {
        if (name !== 'skills' || !isOwnedSkillsBucket(full, owner, hasWorkspacePkgs)) {
          hits.push(`${rel}:1: un-owned generic bucket "${rel}/" weakens domain cohesion; place modules inside their owning domain package (${RULE_ID})`);
        }
      }
    }
    scanBucketDirs(full, resolvedRoot, bucketSet, policy, packages, hasWorkspacePkgs, hits);
  }
};

/** Flags un-owned generic bucket directories (`utils/`, `helpers/`, `common/`, `misc/`, `shared/`, `skills/`). */
export const checkGenericBuckets = (rootDir: string, policy: ResolvedLintPlacementConfig, packages?: readonly PlacementPackageContext[]): PlacementCheckResult => {
  if (policy.mode === INVARIANT_RATCHET_MODE.OFF || !policy.genericBuckets) return { warnings: [], violations: [] };
  const resolvedRoot = path.resolve(rootDir);

  const pkgList = packages ?? discoverPlacementPackages(resolvedRoot, policy);
  const bucketSet = new Set(policy.genericBucketNames.map((n) => n.trim().toLowerCase()).filter(Boolean));
  const hits: string[] = [];

  scanBucketDirs(resolvedRoot, resolvedRoot, bucketSet, policy, pkgList, pkgList.some((p) => p.relDir !== '.'), hits);
  return policy.mode === INVARIANT_RATCHET_MODE.WARN ? { warnings: hits, violations: [] } : { warnings: [], violations: hits };
};
