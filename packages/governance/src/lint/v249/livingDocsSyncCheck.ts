import { PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';
import { isAllowedLintFile } from '../lintPathUtils.ts';
import {
  checkMarkdownRelativeLinks,
  collectMarkdownUnderDir,
  collectPackageRoots,
} from './livingDocsLinks.ts';

/** Options for validating living package READMEs, relative doc links, and public API coverage. */
export interface LivingDocsSyncOptions {
  readonly skipDirs?: ReadonlySet<string>;
  readonly allowedFiles?: ReadonlySet<string>;
  readonly requireExportCoverage?: boolean;
}

const RULE_ID = 'RFC-001-LIVING-PACKAGE-DOCS-SYNC';
const DEFAULT_SKIP_DIRS: ReadonlySet<string> = new Set([
  'node_modules',
  '.git',
  'cdk.out',
  'coverage',
]);
const API_SECTION_RE = /^#{1,6}\s+.*(?:api|exports?|reference|public\s+symbols?|modules?)\b/im;

const readPackageMeta = (pkgDir: string): { name: string; isPrivate: boolean; subpaths: string[] } | null => {
  try {
    const parsed: unknown = JSON.parse(fs.readFileSync(path.join(pkgDir, PACKAGE_MANIFEST_FILENAME), 'utf8'));
    if (typeof parsed !== 'object' || parsed === null) return null;

    const nameVal = Reflect.get(parsed, 'name');
    const exp = Reflect.get(parsed, 'exports');
    const subpaths = typeof exp === 'object' && exp !== null && !Array.isArray(exp) ? Object.keys(exp).filter((k) => k !== '.' && k !== './package.json') : [];
    return {
      name: typeof nameVal === 'string' ? nameVal : '',
      isPrivate: Reflect.get(parsed, 'private') === true,
      subpaths,
    };
  } catch {
    // Unparseable package.json fails install/build checks elsewhere; avoid masking link diagnostics.
    return null;
  }
};

const extractNamedIndexExports = (indexPath: string): { runtime: string[]; types: string[] } => {
  if (!fs.existsSync(indexPath)) return { runtime: [], types: [] };

  const source = fs.readFileSync(indexPath, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const runtime = new Set<string>();
  const types = new Set<string>();

  for (const m of source.matchAll(/\bexport\s+(?:async\s+)?(?:function\*?|const|let|var|class|enum)\s+([A-Za-z_$][A-Za-z0-9_$]*)/g)) if (m[1]) runtime.add(m[1]);
  for (const m of source.matchAll(/\bexport\s+(?:type|interface)\s+([A-Za-z_$][A-Za-z0-9_$]*)/g)) if (m[1]) types.add(m[1]);
  for (const m of source.matchAll(/\bexport\s+(type\s+)?\{([^}]+)\}/g)) {
    for (const part of (m[2] ?? '').split(',').map((p) => p.trim()).filter(Boolean)) {
      const alias = /^([A-Za-z_$][A-Za-z0-9_$]*)(?:\s+as\s+([A-Za-z_$][A-Za-z0-9_$]*))?$/.exec(part.replace(/^type\s+/, ''));
      const sym = alias?.[2] ?? alias?.[1];
      if (sym && sym !== 'default') (Boolean(m[1]) || /^type\s+/.test(part) ? types : runtime).add(sym);
    }
  }
  return { runtime: [...runtime], types: [...types] };
};

const checkExportCoverage = (rootDir: string, pkgDir: string, allowedFiles: ReadonlySet<string>, requireCoverage: boolean): string[] => {
  const readmePath = path.join(pkgDir, 'README.md');
  const relReadme = path.relative(rootDir, readmePath).replace(/\\/g, '/');
  if (isAllowedLintFile(relReadme, allowedFiles)) return [];

  const meta = readPackageMeta(pkgDir);
  if (!meta) return [];

  const readmeText = fs.readFileSync(readmePath, 'utf8');
  if (meta.isPrivate && !requireCoverage && !API_SECTION_RE.test(readmeText)) return [];

  const { runtime, types } = extractNamedIndexExports(path.join(pkgDir, 'src', 'index.ts'));
  if (meta.subpaths.length === 0 && runtime.length === 0 && types.length === 0) return [];

  const sub = (s: string): string => s.replace(/\/?\*$/, '');
  const hasSubpath = meta.subpaths.some((s) => readmeText.includes(sub(s)) || (meta.name.length > 0 && sub(s).length > 2 && readmeText.includes(`${meta.name}/${sub(s).replace(/^\.\//, '')}`)));
  const hasSym = (sym: string): boolean => new RegExp(`\\b${sym.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(readmeText);
  if (hasSubpath || runtime.some(hasSym) || (runtime.length === 0 && types.some(hasSym))) return [];

  const expected = [...meta.subpaths, ...(runtime.length > 0 ? runtime : types)].slice(0, 4).join(', ');
  return [`${relReadme}:1: package README.md does not document public exports or subpaths (${expected}) (${RULE_ID})`];
};

/** Verifies root and workspace package README/docs relative links exist and public API exports are documented. */
export const checkLivingPackageDocsSync = (rootDir: string, options?: LivingDocsSyncOptions): string[] => {
  const skipDirs = options?.skipDirs ?? DEFAULT_SKIP_DIRS;
  const allowedFiles = options?.allowedFiles ?? new Set<string>();
  const hits: string[] = [];

  for (const pkgDir of collectPackageRoots(rootDir, skipDirs)) {
    const docs = [path.join(pkgDir, 'README.md'), ...collectMarkdownUnderDir(path.join(pkgDir, 'docs'), skipDirs)];
    for (const docPath of docs) hits.push(...checkMarkdownRelativeLinks(rootDir, docPath, allowedFiles));
    hits.push(...checkExportCoverage(rootDir, pkgDir, allowedFiles, options?.requireExportCoverage ?? false));
  }
  return hits;
};
