import { PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';
import type { ResolvedLintStructureConfig } from '../config/types/structurePolicy.ts';
import { isAllowedLintFile } from './lintPathUtils.ts';

const readPackageNodeEngine = (pkgPath: string): string | null => {
  try {
    const parsed: unknown = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    if (typeof parsed !== 'object' || parsed === null) return null;

    const engines = Reflect.get(parsed, 'engines');
    if (typeof engines !== 'object' || engines === null) return null;

    const nodeVal = Reflect.get(engines, 'node');
    return typeof nodeVal === 'string' ? nodeVal.trim() : null;
  } catch {
    // Malformed package.json fails install/build checks elsewhere; avoid masking with an uncaught throw.
    return null;
  }
};

/** Verifies single-source `.nvmrc` presence and major-version alignment with `package.json#engines.node`. */
export const checkRuntimeVersionFloor = (
  rootDir: string,
  allowedFiles: ReadonlySet<string>,
  policy: ResolvedLintStructureConfig,
): string[] => {
  if (!policy.runtimeVersionFloor) return [];

  const pkgPath = path.join(rootDir, PACKAGE_MANIFEST_FILENAME);
  if (!fs.existsSync(pkgPath)) return [];

  const nvmrcPath = path.join(rootDir, '.nvmrc');
  if (!fs.existsSync(nvmrcPath)) {
    return isAllowedLintFile('.nvmrc', allowedFiles)
      ? []
      : ['.nvmrc:1: missing .nvmrc single-source Node runtime floor (RFC-001-RUNTIME-VERSION-FLOOR-AND-LATEST)'];
  }

  const nvmrcRaw = fs.readFileSync(nvmrcPath, 'utf8').trim();
  const nvmrcMajor = /^v?(\d+)/.exec(nvmrcRaw)?.[1];
  const engineNode = readPackageNodeEngine(pkgPath);
  const engineMajor = engineNode ? /(\d+)/.exec(engineNode)?.[1] : undefined;

  if (!nvmrcMajor || engineMajor !== nvmrcMajor) {
    if (isAllowedLintFile(PACKAGE_MANIFEST_FILENAME, allowedFiles)) return [];
    return [`package.json:1: engines.node runtime floor must align with .nvmrc (${nvmrcRaw}) (RFC-001-RUNTIME-VERSION-FLOOR-AND-LATEST)`];
  }

  return [];
};

import { checkWorkflowHygiene, checkWorkflowHygieneWarnings } from './workflowHygieneCheck.ts';

/** Runs static repository-level checks (Node runtime floor + workflow hygiene). */
export const runRepoStaticChecks = (
  rootDir: string,
  allowedFiles: ReadonlySet<string>,
  policy: ResolvedLintStructureConfig,
): string[] => {
  return [
    ...checkRuntimeVersionFloor(rootDir, allowedFiles, policy),
    ...checkWorkflowHygiene(rootDir, allowedFiles, policy),
  ];
};

export { checkDirectoryLandingReadmes, resolveDirectoryLandingReadmesMode } from './v250/directoryLandingReadmeCheck.ts';
export { checkWorkflowHygiene, checkWorkflowHygieneWarnings };
