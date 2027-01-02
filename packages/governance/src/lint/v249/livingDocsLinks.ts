import { PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';
import { isAllowedLintFile } from '../lintPathUtils.ts';

const RULE_ID = 'RFC-001-LIVING-PACKAGE-DOCS-SYNC';
const EXTERNAL_TARGET_RE = /^(?:https?:\/\/|mailto:|file:\/\/|data:|javascript:|#)/i;

const shouldSkipDocDir = (name: string, skipDirs: ReadonlySet<string>): boolean =>
  skipDirs.has(name) || name === 'node_modules' || name === 'dist' || name.startsWith('dist-');

/** Recursively collects all Markdown files under `dir`. */
export const collectMarkdownUnderDir = (dir: string, skipDirs: ReadonlySet<string>, out: string[] = []): string[] => {
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return out;

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (shouldSkipDocDir(entry.name, skipDirs)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collectMarkdownUnderDir(full, skipDirs, out);
    else if (entry.name.endsWith('.md')) out.push(full);
  }
  return out;
};

/** Collects root and `packages/*` directories containing both `package.json` and `README.md`. */
export const collectPackageRoots = (rootDir: string, skipDirs: ReadonlySet<string>): string[] => {
  const hasPkgFiles = (d: string): boolean => fs.existsSync(path.join(d, PACKAGE_MANIFEST_FILENAME)) && fs.existsSync(path.join(d, 'README.md'));
  const roots = hasPkgFiles(rootDir) ? [rootDir] : [];
  const pkgsDir = path.join(rootDir, 'packages');
  if (!fs.existsSync(pkgsDir) || !fs.statSync(pkgsDir).isDirectory()) return roots;

  for (const entry of fs.readdirSync(pkgsDir, { withFileTypes: true })) {
    const pkgDir = path.join(pkgsDir, entry.name);
    if (entry.isDirectory() && !shouldSkipDocDir(entry.name, skipDirs) && hasPkgFiles(pkgDir)) roots.push(pkgDir);
  }
  return roots;
};

const resolveDocTarget = (docDir: string, rawInner: string): { target: string; resolved: string } | null => {
  const trimmed = rawInner.trim();
  const target = (trimmed.startsWith('<') && trimmed.indexOf('>') > 1)
    ? trimmed.slice(1, trimmed.indexOf('>')).trim()
    : (trimmed.split(/\s+/)[0] ?? '').trim();
  if (!target || EXTERNAL_TARGET_RE.test(target)) return null;

  const filePart = (target.split('#')[0] ?? '').split('?')[0] ?? '';
  if (!filePart) return null;

  try { return { target, resolved: path.resolve(docDir, decodeURIComponent(filePart)) }; }
  catch { return { target, resolved: path.resolve(docDir, filePart) }; }
};

/** Checks relative Markdown links in `docPath` and reports broken targets on disk. */
export const checkMarkdownRelativeLinks = (rootDir: string, docPath: string, allowedFiles: ReadonlySet<string>): string[] => {
  const relDoc = path.relative(rootDir, docPath).replace(/\\/g, '/');
  if (isAllowedLintFile(relDoc, allowedFiles)) return [];

  const lines = fs.readFileSync(docPath, 'utf8').split('\n');
  const hits: string[] = [];
  let activeFence: string | null = null;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? '';
    const fence = /^\s*(`{3,}|~{3,})/.exec(line)?.[1]?.[0] ?? null;
    if (fence) {
      activeFence = activeFence === fence ? null : activeFence ?? fence;
      continue;
    }
    if (activeFence !== null) continue;
    for (const match of line.replace(/`[^`]*`/g, '').matchAll(/(?<!!)\[[^\]]*\]\(([^)]+)\)/g)) {
      const check = resolveDocTarget(path.dirname(docPath), match[1] ?? '');
      if (check && !fs.existsSync(check.resolved)) hits.push(`${relDoc}:${i + 1}: broken relative Markdown link "${check.target}" (${RULE_ID})`);
    }
  }
  return hits;
};
