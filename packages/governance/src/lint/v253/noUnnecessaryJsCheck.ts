import fs from 'node:fs';
import path from 'node:path';
import { isAllowedLintFile } from '#lint/lintPathUtils.ts';

const RULE_ID = 'RFC-001-NO-UNNECESSARY-JS-FILES';
const JS_EXT_RE = /\.(?:js|mjs|cjs)$/;
const IGNORED_DIRS = new Set([
  'node_modules',
  'dist',
  'coverage',
  'cdk.out',
  '.git',
  'build',
]);

const matchesAllowlistPattern = (relPath: string, patterns: readonly string[]): boolean => {
  for (const pat of patterns) {
    if (pat === relPath) return true;
    if (pat.endsWith('/**') && relPath.startsWith(pat.slice(0, -2))) return true;
    const escaped = pat
      .replace(/[.+^${}()|[\]\\]/g, '\\$&')
      .replace(/\*\*\//g, '__GS__')
      .replace(/\*\*/g, '.*')
      .replace(/\*/g, '[^/]*')
      .replace(/__GS__/g, '(?:.*/)?');
    if (new RegExp(`^${escaped}$`).test(relPath)) return true;
  }
  return false;
};

const scanJsFiles = (
  dir: string,
  rootDir: string,
  skipDirs: ReadonlySet<string>,
  out: string[],
): void => {
  if (!fs.existsSync(dir)) return;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (IGNORED_DIRS.has(ent.name) || ent.name.startsWith('dist-') || skipDirs.has(ent.name)) continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      scanJsFiles(full, rootDir, skipDirs, out);
    } else if (ent.isFile() && JS_EXT_RE.test(ent.name)) {
      out.push(path.relative(rootDir, full).replace(/\\/g, '/'));
    }
  }
};

/** Flags tracked/non-generated `.js`/`.mjs`/`.cjs` files outside the explicit allowlist (`#157`). */
export const checkNoUnnecessaryJsFiles = (
  rootDir: string,
  skipDirs: ReadonlySet<string>,
  allowedFiles: ReadonlySet<string>,
  jsFileAllowlist: readonly string[],
): string[] => {
  const resolvedRoot = path.resolve(rootDir);
  const found: string[] = [];
  scanJsFiles(resolvedRoot, resolvedRoot, skipDirs, found);

  const hits: string[] = [];
  for (const relPath of found) {
    if (isAllowedLintFile(relPath, allowedFiles) || matchesAllowlistPattern(relPath, jsFileAllowlist)) continue;
    hits.push(
      `${relPath}:1: unnecessary JS-family file; migrate to strict TypeScript or document in jsFileAllowlist (${RULE_ID})`,
    );
  }
  return hits;
};
