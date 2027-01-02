import { DTS_EXTENSION, PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';
import { isAllowedLintFile } from '#lint/lintPathUtils.ts';

const RULE_ID = 'RFC-001-EXPLICIT-PACKAGE-BOUNDARIES';

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

const collectPackageManifestPaths = (rootDir: string): string[] => {
  const out: string[] = [];
  const rootPkg = path.join(rootDir, PACKAGE_MANIFEST_FILENAME);
  if (fs.existsSync(rootPkg)) out.push(rootPkg);

  const pkgsDir = path.join(rootDir, 'packages');
  if (!fs.existsSync(pkgsDir) || !fs.statSync(pkgsDir).isDirectory()) return out;

  for (const ent of fs.readdirSync(pkgsDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (!ent.isDirectory()) continue;
    const p = path.join(pkgsDir, ent.name, PACKAGE_MANIFEST_FILENAME);
    if (fs.existsSync(p)) out.push(p);
  }
  return out;
};

/** Enforces explicit `"exports"` (banning `"./*"` / `"./**"` wildcards) and checks deep cross-package imports. */
export const checkExplicitPackageBoundaries = (
  ts: typeof TsModule,
  rootDir: string,
  relTsFiles: readonly string[],
  allowedFiles: ReadonlySet<string>,
): string[] => {
  const resolvedRoot = path.resolve(rootDir);
  const hits: string[] = [];

  for (const pkgPath of collectPackageManifestPaths(resolvedRoot)) {
    const rel = path.relative(resolvedRoot, pkgPath).replace(/\\/g, '/');
    if (isAllowedLintFile(rel, allowedFiles)) continue;
    let parsed: unknown;
    try {
      parsed = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    } catch {
      continue;
    }
    if (!isRecord(parsed) || parsed['private'] === true || typeof parsed['name'] !== 'string') continue;

    const exp = parsed['exports'];
    if (!isRecord(exp)) {
      hits.push(`${rel}:1: publishable package must declare explicit "exports" map (${RULE_ID})`);
      continue;
    }
    for (const subKey of Object.keys(exp)) {
      if (subKey.includes('*')) {
        hits.push(`${rel}:1: wildcard export "${subKey}" is forbidden; declare explicit subpaths (${RULE_ID})`);
      }
    }
  }

  for (const relFile of relTsFiles) {
    if (isAllowedLintFile(relFile, allowedFiles) || relFile.endsWith(DTS_EXTENSION)) continue;
    const absFile = path.resolve(resolvedRoot, relFile);
    const sf = ts.createSourceFile(absFile, fs.readFileSync(absFile, 'utf8'), ts.ScriptTarget.Latest, true);
    for (const st of sf.statements) {
      if ((!ts.isImportDeclaration(st) && !ts.isExportDeclaration(st)) || !st.moduleSpecifier || !ts.isStringLiteral(st.moduleSpecifier)) continue;
      const spec = st.moduleSpecifier.text;
      if (/^@[^/]+\/[^/]+\/(?:src|dist)\//.test(spec)) {
        const line = sf.getLineAndCharacterOfPosition(st.getStart(sf)).line + 1;
        hits.push(`${relFile}:${line}: deep cross-package import "${spec}" bypasses package "exports" (${RULE_ID})`);
      }
    }
  }

  return hits;
};
