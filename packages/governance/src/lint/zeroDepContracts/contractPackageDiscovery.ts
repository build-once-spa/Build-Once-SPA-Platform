import { PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';

const RULE_TAG = 'RFC-001-ZERO-DEP-SHARED-CONTRACTS';
const AUTO_DETECT_KEYWORDS: ReadonlySet<string> = new Set(['data-types', 'contracts']);

/** Parsed manifest metadata for a discovered Wave-0 contract package. */
export interface ContractPackageDescriptor {
  readonly dir: string;
  readonly relDir: string;
  readonly name: string;
  readonly manifestRelPath: string;
  readonly manifest: Readonly<Record<string, unknown>>;
}

const globToRegExp = (pattern: string): RegExp => {
  const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.');
  return new RegExp(`^${escaped}$`);
};

const matchesAnyPattern = (candidates: readonly string[], patterns: readonly RegExp[]): boolean =>
  patterns.some((re) => candidates.some((c) => re.test(c)));

const isPlainRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const readJsonRecord = (filePath: string): Readonly<Record<string, unknown>> | undefined => {
  try {
    const parsed: unknown = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return isPlainRecord(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
};

const hasContractKeyword = (manifest: Readonly<Record<string, unknown>>): boolean => {
  const keywords = manifest['keywords'];
  if (!Array.isArray(keywords)) return false;
  return keywords.some((kw) => typeof kw === 'string' && AUTO_DETECT_KEYWORDS.has(kw));
};

const isAutoDetectedContractPackage = (manifest: Readonly<Record<string, unknown>>): boolean =>
  manifest['sideEffects'] === false && hasContractKeyword(manifest);

/** Discovers Wave-0 contract packages under `packages/*` by metadata auto-detection or explicit patterns. */
export const discoverContractPackages = (
  rootDir: string,
  configuredPatterns: readonly string[],
): readonly ContractPackageDescriptor[] => {
  const packagesDir = path.join(rootDir, 'packages');
  if (!fs.existsSync(packagesDir) || !fs.statSync(packagesDir).isDirectory()) return [];

  const compiled = configuredPatterns.map(globToRegExp);
  const entries = fs.readdirSync(packagesDir, { withFileTypes: true }).filter((e) => e.isDirectory());
  const discovered: ContractPackageDescriptor[] = [];

  for (const entry of entries) {
    const pkgDir = path.join(packagesDir, entry.name);
    const manifestPath = path.join(pkgDir, PACKAGE_MANIFEST_FILENAME);
    if (!fs.existsSync(manifestPath)) continue;

    const manifest = readJsonRecord(manifestPath);
    if (!manifest) continue;

    const relDir = `packages/${entry.name}`;
    const name = typeof manifest['name'] === 'string' ? manifest['name'] : relDir;
    const matchedByConfig = matchesAnyPattern([name, entry.name, relDir], compiled);

    if (matchedByConfig || isAutoDetectedContractPackage(manifest)) {
      discovered.push({
        dir: pkgDir,
        relDir,
        name,
        manifestRelPath: `${relDir}/package.json`,
        manifest,
      });
    }
  }

  return discovered;
};

const collectWildcardExportKeys = (exportsField: Readonly<Record<string, unknown>>): readonly string[] =>
  Object.keys(exportsField).filter((key) => key === './*' || key.includes('*'));

/** Validates `package.json` invariants (`dependencies`, `sideEffects`, explicit `exports` subpath map). */
export const checkContractPackageManifest = (pkg: ContractPackageDescriptor): readonly string[] => {
  const hits: string[] = [];
  const deps = pkg.manifest['dependencies'];
  if (isPlainRecord(deps) && Object.keys(deps).length > 0) {
    hits.push(
      `${pkg.manifestRelPath}: Wave-0 contract package "${pkg.name}" must have zero runtime dependencies (${RULE_TAG})`,
    );
  }

  if (pkg.manifest['sideEffects'] !== false) {
    hits.push(
      `${pkg.manifestRelPath}: Wave-0 contract package "${pkg.name}" must declare "sideEffects": false (${RULE_TAG})`,
    );
  }

  const exportsField = pkg.manifest['exports'];
  if (!isPlainRecord(exportsField) || Object.keys(exportsField).length === 0) {
    hits.push(
      `${pkg.manifestRelPath}: Wave-0 contract package "${pkg.name}" must declare an explicit "exports" subpath map (${RULE_TAG})`,
    );
  } else {
    const wildcards = collectWildcardExportKeys(exportsField);
    if (wildcards.length > 0) {
      hits.push(
        `${pkg.manifestRelPath}: wildcard exports (${wildcards.join(', ')}) are forbidden in Wave-0 contract package "${pkg.name}" (${RULE_TAG})`,
      );
    }
  }

  return hits;
};
