import { PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';
import type { ResolvedRuntimeEnginesPolicyConfig } from '#config/types/runtimeEnginesPolicy.ts';
import type { ResolvedLintStructureConfig } from '#config/types/structurePolicy.ts';
import { isAllowedLintFile } from '#lint/lintPathUtils.ts';
import { classifyPackageRuntime } from './runtimeEngineClassifier.ts';
import {
  compareSemver,
  extractFloorVersions,
  hasUpperBoundOperator,
  readManifestEngineInfo,
  type ManifestEngineInfo,
} from './runtimeEngineRange.ts';

const UPPER_BOUND_RULE_ID = 'RFC-001-NO-PURE-JS-ENGINE-UPPER-BOUND';
const HYGIENE_RULE_ID = 'RFC-001-RUNTIME-ENGINE-HYGIENE';

const validateNodeEngineRange = (
  relPkg: string, pkgName: string, dirName: string | null, nodeRange: string,
  hasGypfile: boolean, cfg: ResolvedRuntimeEnginesPolicyConfig, hits: string[],
): void => {
  const nativeAllow = new Set(cfg.nativeAddonAllowlist);
  const isNative = hasGypfile || nativeAllow.has(pkgName) || (dirName !== null && nativeAllow.has(dirName));
  if (!isNative && hasUpperBoundOperator(nodeRange)) {
    hits.push(`${relPkg}:1: engines.node "${nodeRange}" must omit upper-bound operators (<, <=, ^, ~, .x) (${UPPER_BOUND_RULE_ID})`);
  }

  const floors = extractFloorVersions(nodeRange);
  if (!floors) {
    hits.push(`${relPkg}:1: engines.node "${nodeRange}" must declare an even LTS Node floor >=${cfg.minNodeLtsMajor} (${HYGIENE_RULE_ID})`);
    return;
  }

  for (const floor of floors) {
    if (floor.major % 2 !== 0) {
      hits.push(`${relPkg}:1: engines.node "${nodeRange}" uses odd major Node ${floor.major}; require even LTS >=${cfg.minNodeLtsMajor} (${HYGIENE_RULE_ID})`);
    } else if (floor.major < cfg.minNodeLtsMajor) {
      hits.push(`${relPkg}:1: engines.node "${nodeRange}" floor Node ${floor.major} is below LTS major ${cfg.minNodeLtsMajor} (${HYGIENE_RULE_ID})`);
    }
  }
};

const checkClassCRoot = (
  resolvedRoot: string, info: ManifestEngineInfo,
  cfg: ResolvedRuntimeEnginesPolicyConfig, hits: string[],
): void => {
  if (info.nodeRange !== undefined) {
    const pkgName = typeof info.pkg['name'] === 'string' ? info.pkg['name'] : '';
    validateNodeEngineRange(PACKAGE_MANIFEST_FILENAME, pkgName, null, info.nodeRange, info.pkg['gypfile'] === true, cfg, hits);
  }

  const nvmrcPath = path.join(resolvedRoot, '.nvmrc');
  if (!fs.existsSync(nvmrcPath)) return;

  const nvmrcRaw = fs.readFileSync(nvmrcPath, 'utf8').trim();
  const nvmrcMajor = /^v?(\d+)/.exec(nvmrcRaw)?.[1];
  if (!info.devRuntimeVersion) {
    hits.push(`package.json:1: Class C private root must declare devEngines.runtime for "node" aligned with .nvmrc (${nvmrcRaw}) (${HYGIENE_RULE_ID})`);
    return;
  }

  const runtimeMajor = extractFloorVersions(info.devRuntimeVersion)?.[0]?.major;
  if (nvmrcMajor && (runtimeMajor === undefined || String(runtimeMajor) !== nvmrcMajor)) {
    hits.push(`package.json:1: devEngines.runtime.version "${info.devRuntimeVersion}" must align with .nvmrc major ${nvmrcMajor} (${HYGIENE_RULE_ID})`);
  }
};

const checkClassBPackage = (
  relPkg: string, pkgName: string, dirName: string, hasGypfile: boolean,
  nodeRange: string | undefined, cfg: ResolvedRuntimeEnginesPolicyConfig, hits: string[],
): void => {
  if (!nodeRange) {
    hits.push(`${relPkg}:1: Class B Node/CLI package must declare engines.node "${cfg.minCliNodeRange}" (${HYGIENE_RULE_ID})`);
    return;
  }

  validateNodeEngineRange(relPkg, pkgName, dirName, nodeRange, hasGypfile, cfg, hits);
  const minCliFloor = extractFloorVersions(cfg.minCliNodeRange)?.[0];
  const pkgFloors = extractFloorVersions(nodeRange);
  if (minCliFloor && pkgFloors && pkgFloors.some((f) => compareSemver(f, minCliFloor) < 0)) {
    hits.push(`${relPkg}:1: Class B engines.node "${nodeRange}" is below required CLI floor "${cfg.minCliNodeRange}" (${HYGIENE_RULE_ID})`);
  }
};

const checkWorkspacePackage = (
  pkgDir: string, dirName: string, relPkg: string, info: ManifestEngineInfo,
  cfg: ResolvedRuntimeEnginesPolicyConfig, hits: string[],
): void => {
  const pkgName = typeof info.pkg['name'] === 'string' ? info.pkg['name'] : dirName;
  const { runtimeClass, hasGypfile } = classifyPackageRuntime(pkgDir, info.pkg);

  if (runtimeClass === 'class-c-private') {
    if (info.nodeRange !== undefined) validateNodeEngineRange(relPkg, pkgName, dirName, info.nodeRange, hasGypfile, cfg, hits);
    return;
  }
  if (runtimeClass === 'class-b-node') {
    checkClassBPackage(relPkg, pkgName, dirName, hasGypfile, info.nodeRange, cfg, hits);
    return;
  }

  const allowClassA = new Set(cfg.classAAllowEnginesPackages);
  if (info.nodeRange === undefined && !info.hasEngines) return;
  if (!allowClassA.has(pkgName) && !allowClassA.has(dirName)) {
    hits.push(`${relPkg}:1: Class A browser/isomorphic package must omit engines.node unless in classAAllowEnginesPackages (${HYGIENE_RULE_ID})`);
    return;
  }
  if (info.nodeRange !== undefined) validateNodeEngineRange(relPkg, pkgName, dirName, info.nodeRange, hasGypfile, cfg, hits);
};

/** Enforces 3-class runtime engine hygiene across root (`devEngines.runtime`) and workspace packages (`engines.node`). */
export const checkRuntimeEngines = (
  rootDir: string, allowedFiles: ReadonlySet<string>, policy: ResolvedLintStructureConfig,
): string[] => {
  if (!policy.runtimeEngines.enabled) return [];

  const resolvedRoot = path.resolve(rootDir);
  const hits: string[] = [];
  const rootPkgPath = path.join(resolvedRoot, PACKAGE_MANIFEST_FILENAME);
  const rootInfo = fs.existsSync(rootPkgPath) && !isAllowedLintFile(PACKAGE_MANIFEST_FILENAME, allowedFiles) ? readManifestEngineInfo(rootPkgPath) : null;
  if (rootInfo && classifyPackageRuntime(resolvedRoot, rootInfo.pkg).runtimeClass === 'class-c-private') {
    checkClassCRoot(resolvedRoot, rootInfo, policy.runtimeEngines, hits);
  }

  const pkgsDir = path.join(resolvedRoot, 'packages');
  if (!fs.existsSync(pkgsDir) || !fs.statSync(pkgsDir).isDirectory()) return hits;

  for (const ent of fs.readdirSync(pkgsDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (!ent.isDirectory()) continue;
    const pkgDir = path.join(pkgsDir, ent.name);
    const relPkg = `packages/${ent.name}/package.json`;
    const pkgPath = path.join(pkgDir, PACKAGE_MANIFEST_FILENAME);

    const info = fs.existsSync(pkgPath) && !isAllowedLintFile(relPkg, allowedFiles) ? readManifestEngineInfo(pkgPath) : null;
    if (info) checkWorkspacePackage(pkgDir, ent.name, relPkg, info, policy.runtimeEngines, hits);
  }

  return hits;
};
