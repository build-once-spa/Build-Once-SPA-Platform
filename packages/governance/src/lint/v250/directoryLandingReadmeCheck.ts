import { PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';
import type {
  DirectoryLandingReadmeExemption,
  ResolvedLintDirectoryLandingReadmesConfig,
  ResolvedLintStructureConfig,
  StructureCheckMode,
} from '#config/types/structurePolicy.ts';
import { matchesGlobPatterns } from '#rfc/rfcRuleMatcher.ts';
import { isAllowedLintFile } from '../lintPathUtils.ts';

const RULE_ID = 'RFC-001-DIRECTORY-LANDING-README';

const normalizeRel = (rel: string): string => {
  return rel.replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/+$/, '');
};

const isUnderAllowedDir = (rel: string, allowedDirs: ReadonlySet<string>): boolean => {
  return [...allowedDirs].some((dir) => rel === dir || rel.startsWith(`${dir}/`));
};

const matchesExcludedDir = (rel: string, name: string, patterns: readonly string[]): boolean => {
  return patterns.some((rawPattern) => {
    const pattern = normalizeRel(rawPattern);
    return pattern.length > 0 && (rel === pattern || rel.startsWith(`${pattern}/`) || name === pattern || matchesGlobPatterns(rel, [pattern]) || matchesGlobPatterns(name, [pattern]));
  });
};

const hasExemption = (rel: string, exemptions: readonly DirectoryLandingReadmeExemption[]): boolean => {
  return exemptions.some((entry) => {
    const target = normalizeRel(entry.path);
    const reason = entry.reason.trim();
    return target.length > 0 && reason.length > 0 && (rel === target || rel.startsWith(`${target}/`));
  });
};

const subtreeHasMarkdown = (
  dir: string,
  rel: string,
  skipDirs: ReadonlySet<string>,
  config: ResolvedLintDirectoryLandingReadmesConfig,
): boolean => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || skipDirs.has(entry.name)) continue;
    const childRel = `${rel}/${entry.name}`;
    if (matchesExcludedDir(childRel, entry.name, config.excludeDirs)) continue;
    if (entry.isFile() && entry.name.toLowerCase().endsWith('.md')) return true;
    if (entry.isDirectory() && subtreeHasMarkdown(path.join(dir, entry.name), childRel, skipDirs, config)) return true;
  }
  return false;
};

const collectTestReadmes = (rootDir: string, relBase: string, skipDirs: ReadonlySet<string>, hits: string[]): void => {
  const dir = path.join(rootDir, relBase);
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return;

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory() || skipDirs.has(entry.name)) continue;
    const childRel = `${relBase}/${entry.name}`;
    if (entry.name === '__tests__') {
      if (fs.existsSync(path.join(rootDir, childRel, 'README.md'))) {
        hits.push(`${childRel}/README.md:1: boilerplate README.md inside __tests__/ is discouraged (${RULE_ID})`);
      }
      continue;
    }
    collectTestReadmes(rootDir, childRel, skipDirs, hits);
  }
};

/** Resolves the effective landing-README mode, inheriting `lint.structure.mode` when configured. */
export const resolveDirectoryLandingReadmesMode = (policy: ResolvedLintStructureConfig): StructureCheckMode => {
  const config = policy.directoryLandingReadmes;
  if (!config.enabled || config.mode === 'off') return 'off';
  return config.mode === 'inherit' ? policy.mode : config.mode;
};

/** Audits curated docs/hub directories and workspace package roots for landing READMEs with exclusions/exemptions. */
export const checkDirectoryLandingReadmes = (
  rootDir: string,
  skipDirs: ReadonlySet<string>,
  allowedDirs: ReadonlySet<string>,
  allowedFiles: ReadonlySet<string>,
  policy: ResolvedLintStructureConfig,
): string[] => {
  const config = policy.directoryLandingReadmes;
  if (!config.enabled || config.mode === 'off') return [];

  const hits: string[] = [];
  const visited = new Set<string>();
  const excluded = (rel: string, name: string): boolean => matchesExcludedDir(rel, name, config.excludeDirs);

  const checkDocDir = (rel: string): void => {
    if (visited.has(rel) || isUnderAllowedDir(rel, allowedDirs)) return;
    visited.add(rel);
    const dir = path.join(rootDir, rel);
    if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return;
    if (hasExemption(rel, config.exemptions)) return;

    const entries = fs
      .readdirSync(dir, { withFileTypes: true })
      .filter((entry) => !entry.name.startsWith('.') && !skipDirs.has(entry.name))
      .filter((entry) => !excluded(`${rel}/${entry.name}`, entry.name))
      .sort((a, b) => a.name.localeCompare(b.name));

    if (entries.length >= 2 && subtreeHasMarkdown(dir, rel, skipDirs, config) && !fs.existsSync(path.join(dir, 'README.md'))) {
      hits.push(`${rel}: missing landing README.md in curated docs directory (${RULE_ID})`);
    }

    for (const entry of entries) {
      if (entry.isDirectory()) checkDocDir(`${rel}/${entry.name}`);
    }
  };

  for (const rawRoot of config.includeDirs) {
    const rel = normalizeRel(rawRoot);
    if (rel.length > 0) checkDocDir(rel);
  }

  const packagesDir = path.join(rootDir, 'packages');
  if (fs.existsSync(packagesDir) && fs.statSync(packagesDir).isDirectory()) {
    for (const pkg of fs.readdirSync(packagesDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const relPkg = `packages/${pkg.name}`;
      if (!pkg.isDirectory() || skipDirs.has(pkg.name) || allowedDirs.has(relPkg) || hasExemption(relPkg, config.exemptions)) continue;
      const pkgDir = path.join(packagesDir, pkg.name);
      if (
        fs.existsSync(path.join(pkgDir, PACKAGE_MANIFEST_FILENAME)) &&
        !fs.existsSync(path.join(pkgDir, 'README.md')) &&
        !isAllowedLintFile(`${relPkg}/README.md`, allowedFiles)
      ) {
        hits.push(`${relPkg}: missing landing README.md in workspace package root (${RULE_ID})`);
      }
    }
  }

  const testHits: string[] = [];
  collectTestReadmes(rootDir, 'src', skipDirs, testHits);
  collectTestReadmes(rootDir, 'packages', skipDirs, testHits);
  for (const hit of testHits) {
    const file = hit.split(':')[0] ?? '';
    if (!isAllowedLintFile(file, allowedFiles)) hits.push(hit);
  }
  return hits;
};
