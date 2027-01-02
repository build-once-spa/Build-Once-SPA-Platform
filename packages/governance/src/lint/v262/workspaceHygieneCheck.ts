import { DTS_EXTENSION, PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';

interface WorkspacePkgMeta {
  readonly name: string;
  readonly dir: string;
  readonly relPkgJson: string;
  readonly prodDeps: ReadonlySet<string>;
  readonly devDeps: ReadonlySet<string>;
}

const TS_FILE_RE = /\.(ts|tsx|mts|cts)$/;
const TEST_PATH_RE = /(?:^|\/)(?:__tests__|tests)\/|\.(?:test|spec)\.[cm]?tsx?$/;

const extractPackageName = (specifier: string): string | null => {
  if (specifier.startsWith('.') || specifier.startsWith('/') || specifier.startsWith('#') || specifier.startsWith('node:')) {
    return null;
  }
  if (specifier.startsWith('@')) {
    const parts = specifier.split('/');
    return parts.length >= 2 ? `${parts[0]}/${parts[1]}` : null;
  }
  return specifier.split('/')[0] ?? null;
};

const isPlainRecord = (obj: unknown): obj is Record<string, unknown> =>
  typeof obj === 'object' && obj !== null && !Array.isArray(obj);

const readPkgDeps = (obj: unknown): ReadonlySet<string> => {
  if (!isPlainRecord(obj)) return new Set();
  return new Set(Object.keys(obj));
};

const collectPackageTsFiles = (dir: string, skipDirs: ReadonlySet<string>, out: string[]): void => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!skipDirs.has(entry.name) && !entry.name.startsWith('.')) {
        collectPackageTsFiles(path.join(dir, entry.name), skipDirs, out);
      }
      continue;
    }
    if (TS_FILE_RE.test(entry.name) && !entry.name.endsWith(DTS_EXTENSION)) {
      out.push(path.join(dir, entry.name));
    }
  }
};

/** Flags `packages/<dir>` ghost directories without `package.json` and undeclared workspace package imports (`RFC-001-WORKSPACE-DEP-AND-DIR-HYGIENE`). */
export const checkWorkspaceDepAndDirHygiene = (
  ts: typeof TsModule,
  rootDir: string,
  skipDirs: ReadonlySet<string>,
  allowedGhostDirs: ReadonlySet<string> = new Set(),
): string[] => {
  const packagesRoot = path.join(rootDir, 'packages');
  if (!fs.existsSync(packagesRoot) || !fs.statSync(packagesRoot).isDirectory()) return [];

  const hits: string[] = [];
  const pkgs: WorkspacePkgMeta[] = [];

  for (const entry of fs.readdirSync(packagesRoot, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name.startsWith('.') || skipDirs.has(entry.name)) continue;
    const pkgDir = path.join(packagesRoot, entry.name);
    const pkgJsonPath = path.join(pkgDir, PACKAGE_MANIFEST_FILENAME);
    if (!fs.existsSync(pkgJsonPath)) {
      if (!allowedGhostDirs.has(entry.name) && !allowedGhostDirs.has(`packages/${entry.name}`)) {
        hits.push(
          `packages/${entry.name}: ghost package directory without package.json is forbidden (RFC-001-WORKSPACE-DEP-AND-DIR-HYGIENE)`,
        );
      }
      continue;
    }

    const parsedRaw: unknown = JSON.parse(fs.readFileSync(pkgJsonPath, 'utf8'));
    if (!isPlainRecord(parsedRaw)) continue;

    const name = typeof parsedRaw['name'] === 'string' ? parsedRaw['name'].trim() : '';
    if (!name) continue;

    const prodDeps = new Set<string>([
      ...readPkgDeps(parsedRaw['dependencies']),
      ...readPkgDeps(parsedRaw['peerDependencies']),
      ...readPkgDeps(parsedRaw['optionalDependencies']),
    ]);

    pkgs.push({
      name, dir: pkgDir, relPkgJson: `packages/${entry.name}/package.json`,
      prodDeps, devDeps: readPkgDeps(parsedRaw['devDependencies']),
    });
  }

  const workspaceNames = new Set(pkgs.map((p) => p.name));
  for (const pkg of pkgs) {
    const tsFiles: string[] = [];
    collectPackageTsFiles(pkg.dir, skipDirs, tsFiles);

    for (const file of tsFiles) {
      const rel = path.relative(rootDir, file).replace(/\\/g, '/');
      const isTestFile = TEST_PATH_RE.test(rel);
      const sf = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);

      for (const stmt of sf.statements) {
        const spec = (ts.isImportDeclaration(stmt) || ts.isExportDeclaration(stmt)) ? stmt.moduleSpecifier : undefined;
        if (!spec || !ts.isStringLiteral(spec)) continue;

        const importedPkg = extractPackageName(spec.text);
        if (!importedPkg || !workspaceNames.has(importedPkg) || importedPkg === pkg.name) continue;

        const declared = pkg.prodDeps.has(importedPkg) || (isTestFile && pkg.devDeps.has(importedPkg));
        if (!declared) {
          const line = sf.getLineAndCharacterOfPosition(spec.getStart(sf)).line + 1;
          hits.push(
            `${rel}:${line}: undeclared workspace import "${importedPkg}" is missing from ${pkg.relPkgJson} (RFC-001-WORKSPACE-DEP-AND-DIR-HYGIENE)`,
          );
        }
      }
    }
  }

  return hits;
};
