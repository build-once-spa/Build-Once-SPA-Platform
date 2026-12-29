import fs from 'node:fs/promises';
import path from 'node:path';
import type { DiscoveredPackage } from '../types.ts';
import type { ExportMapLintOptions, ExportMapLintResult } from './types.ts';

const isPlainRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

const collectExportTargetStrings = (value: unknown, out: string[]): void => {
  if (typeof value === 'string') {
    out.push(value);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectExportTargetStrings(item, out);
    return;
  }
  if (isPlainRecord(value)) {
    for (const [cond, child] of Object.entries(value)) {
      if (cond === '@openclient/source') continue;
      collectExportTargetStrings(child, out);
    }
  }
};

const collectSrcFiles = async (dir: string, out: string[]): Promise<void> => {
  try {
    await fs.access(dir);
  } catch {
    return;
  }

  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const ent of entries) {
    if (ent.name === 'node_modules' || ent.name === '__tests__' || ent.name === '__fixtures__') continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) await collectSrcFiles(full, out);
    else if (/\.(?:[cm]?ts|[cm]?js)$/.test(ent.name) && !ent.name.endsWith('.d.ts') && !/\.(?:test|spec)\./.test(ent.name)) {
      out.push(full);
    }
  }
};

const IMPORT_SPEC_RE = /(?:from|import)\s*\(?\s*['"]([^'"]+)['"]\s*\)?/g;

const extractDeclaredSubpaths = (pkg: DiscoveredPackage): Set<string> | null => {
  const exp = pkg.manifest.exports;
  if (!isPlainRecord(exp)) return null;
  const subpaths = new Set<string>();
  for (const key of Object.keys(exp)) {
    if (key === '.') subpaths.add(pkg.name);
    else if (key.startsWith('./') && !key.includes('*')) subpaths.add(`${pkg.name}/${key.slice(2)}`);
  }
  return subpaths;
};

const checkCrossPackageDeepImports = async (
  pkg: DiscoveredPackage,
  workspacePackages: ReadonlyArray<DiscoveredPackage>,
  errors: string[],
): Promise<void> => {
  const srcFiles: string[] = [];
  await collectSrcFiles(path.join(pkg.dir, 'src'), srcFiles);
  if (srcFiles.length === 0) return;

  const knownSubpaths = new Map<string, Set<string>>();
  for (const ws of workspacePackages) {
    const subs = extractDeclaredSubpaths(ws);
    if (subs) knownSubpaths.set(ws.name, subs);
  }

  for (const file of srcFiles) {
    const raw = await fs.readFile(file, 'utf8');
    const rel = path.relative(pkg.dir, file).replace(/\\/g, '/');

    IMPORT_SPEC_RE.lastIndex = 0;
    let match = IMPORT_SPEC_RE.exec(raw);
    while (match) {
      const spec = match[1] ?? '';

      if (/^@[^/]+\/[^/]+\/(?:src|dist)\//.test(spec)) {
        errors.push(`${rel}: deep cross-package import "${spec}" bypasses package "exports".`);
      } else {
        for (const [wsName, subs] of knownSubpaths.entries()) {
          if (spec.startsWith(`${wsName}/`) && !subs.has(spec)) {
            errors.push(`${rel}: undeclared subpath import "${spec}" is not exported by ${wsName}.`);
          }
        }
      }
      match = IMPORT_SPEC_RE.exec(raw);
    }
  }
};

/** Validates explicit `package.json#exports`, bans wildcard `"./*"` keys, and checks cross-package deep imports. */
export const lintPackageExportMap = async (
  pkg: DiscoveredPackage,
  options: ExportMapLintOptions = {},
): Promise<ExportMapLintResult> => {
  const requireExplicitExports = options.requireExplicitExports ?? true;
  const checkTargetsExist = options.checkTargetsExist ?? true;
  const checkDeepImports = options.checkDeepImports ?? true;
  const errors: string[] = [];
  const exp = pkg.manifest.exports;

  if (!exp) {
    if (requireExplicitExports) {
      errors.push(`${pkg.name || pkg.dir}: missing explicit "exports" map (RFC-001-EXPLICIT-PACKAGE-BOUNDARIES).`);
    }
  } else if (!isPlainRecord(exp)) {
    errors.push(`${pkg.name || pkg.dir}: "exports" must be an object mapping explicit entrypoints.`);
  } else {
    for (const [subKey, targetVal] of Object.entries(exp)) {
      if (subKey.includes('*')) {
        errors.push(`${pkg.name || pkg.dir}: wildcard export "${subKey}" is forbidden; declare explicit subpaths (RFC-001-EXPLICIT-PACKAGE-BOUNDARIES).`);
        continue;
      }
      if (checkTargetsExist) {
        const targets: string[] = [];
        collectExportTargetStrings(targetVal, targets);
        for (const target of targets) {
          try {
            await fs.access(path.resolve(pkg.dir, target));
          } catch {
            errors.push(`${pkg.name || pkg.dir}: declared export "${subKey}" target does not exist: ${target}`);
          }
        }
      }
    }
  }

  if (checkDeepImports) {
    await checkCrossPackageDeepImports(pkg, options.workspacePackages ?? [], errors);
  }

  return { ok: errors.length === 0, packageName: pkg.name, errors };
};
