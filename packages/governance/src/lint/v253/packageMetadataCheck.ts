import { PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';
import { isAllowedLintFile } from '#lint/lintPathUtils.ts';

const RULE_ID = 'RFC-001-PACKAGE-METADATA-HYGIENE';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0;

const readJsonRecord = (filePath: string): Record<string, unknown> | null => {
  try {
    const parsed: unknown = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return isRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
};

const checkRootManifest = (rootDir: string, allowedFiles: ReadonlySet<string>, hits: string[]): void => {
  const pkgPath = path.join(rootDir, PACKAGE_MANIFEST_FILENAME);
  if (!fs.existsSync(pkgPath) || isAllowedLintFile(PACKAGE_MANIFEST_FILENAME, allowedFiles)) return;

  const pkg = readJsonRecord(pkgPath);
  if (!pkg) return;

  if (pkg['type'] !== 'module') hits.push(`package.json:1: root package.json must declare "type": "module" (${RULE_ID})`);
  if (!isNonEmptyString(pkg['packageManager'])) hits.push(`package.json:1: root package.json must declare "packageManager" (${RULE_ID})`);

  const repo = isRecord(pkg['repository']) ? pkg['repository'] : null;
  const bugs = isRecord(pkg['bugs']) ? pkg['bugs'] : null;
  if (!repo || !isNonEmptyString(repo['url'])) hits.push(`package.json:1: root package.json must declare "repository.url" (${RULE_ID})`);
  if (!isNonEmptyString(pkg['homepage'])) hits.push(`package.json:1: root package.json must declare "homepage" (${RULE_ID})`);
  if (!bugs || !isNonEmptyString(bugs['url'])) hits.push(`package.json:1: root package.json must declare "bugs.url" (${RULE_ID})`);
};

const checkPublishablePackageManifest = (
  dirName: string,
  relPkg: string,
  pkg: Record<string, unknown>,
  hits: string[],
): void => {
  const exp = isRecord(pkg['exports']) ? pkg['exports'] : null;
  if (exp && exp['./package.json'] !== './package.json') {
    hits.push(`${relPkg}:1: exports must include "./package.json": "./package.json" (${RULE_ID})`);
  }

  const sideEffects = pkg['sideEffects'];
  if (typeof sideEffects !== 'boolean' && !Array.isArray(sideEffects)) {
    hits.push(`${relPkg}:1: publishable package must explicitly declare "sideEffects" (${RULE_ID})`);
  }

  const repo = isRecord(pkg['repository']) ? pkg['repository'] : null;
  if (!repo || !isNonEmptyString(repo['url']) || repo['directory'] !== `packages/${dirName}`) {
    hits.push(`${relPkg}:1: repository.directory must equal "packages/${dirName}" with repository.url (${RULE_ID})`);
  }

  const bugs = isRecord(pkg['bugs']) ? pkg['bugs'] : null;
  if (!isNonEmptyString(pkg['homepage'])) hits.push(`${relPkg}:1: publishable package must declare "homepage" (${RULE_ID})`);
  if (!bugs || !isNonEmptyString(bugs['url'])) hits.push(`${relPkg}:1: publishable package must declare "bugs.url" (${RULE_ID})`);

  const keywords = pkg['keywords'];
  if (!Array.isArray(keywords) || keywords.length === 0 || keywords.some((k) => !isNonEmptyString(k))) {
    hits.push(`${relPkg}:1: publishable package must declare non-empty "keywords" (${RULE_ID})`);
  }

  if (pkg['engines'] !== undefined) {
    const engines = isRecord(pkg['engines']) ? pkg['engines'] : null;
    if (!engines || !isNonEmptyString(engines['node'])) {
      hits.push(`${relPkg}:1: engines must declare a valid "node" constraint when present (${RULE_ID})`);
    }
  }
};

/** Validates root ESM/tooling metadata and publishable package metadata (`./package.json` export, `sideEffects`, links, `keywords`). */
export const checkPackageMetadataHygiene = (
  rootDir: string,
  allowedFiles: ReadonlySet<string>,
): string[] => {
  const resolvedRoot = path.resolve(rootDir);
  const hits: string[] = [];
  checkRootManifest(resolvedRoot, allowedFiles, hits);

  const pkgsDir = path.join(resolvedRoot, 'packages');
  if (!fs.existsSync(pkgsDir) || !fs.statSync(pkgsDir).isDirectory()) return hits;

  const entries = fs.readdirSync(pkgsDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  for (const ent of entries) {
    if (!ent.isDirectory()) continue;
    const pkgPath = path.join(pkgsDir, ent.name, PACKAGE_MANIFEST_FILENAME);
    const relPkg = path.relative(resolvedRoot, pkgPath).replace(/\\/g, '/');
    if (!fs.existsSync(pkgPath) || isAllowedLintFile(relPkg, allowedFiles)) continue;

    const pkg = readJsonRecord(pkgPath);
    if (!pkg || pkg['private'] === true || !isNonEmptyString(pkg['name'])) continue;
    checkPublishablePackageManifest(ent.name, relPkg, pkg, hits);
  }

  return hits;
};
