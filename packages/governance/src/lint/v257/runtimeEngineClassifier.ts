import { DTS_EXTENSION } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';
import { isTestFileName } from '#lint/lintPathUtils.ts';

/** 3-class package runtime classification (`#487`). */
export type PackageRuntimeClass = 'class-a-browser' | 'class-b-node' | 'class-c-private';

/** Evidence-backed classification summary for a workspace or root package manifest. */
export interface PackageRuntimeClassification {
  readonly runtimeClass: PackageRuntimeClass;
  readonly hasBin: boolean;
  readonly hasGypfile: boolean;
  readonly nodeProtocolImports: readonly string[];
}

const SOURCE_FILE_EXT_RE = /\.(?:[cm]?[jt]s|tsx|jsx)$/;
const SKIP_SRC_DIRS = new Set(['__tests__', '__fixtures__', 'node_modules', 'dist']);
const NODE_SPECIFIER_RE = /(?:import\s+[\s\S]*?from\s+|export\s+[\s\S]*?from\s+|(?:import|require)\s*\(\s*|import\s+)['"](node:[^'"]+)['"]/g;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const hasDeclaredBin = (manifest: Readonly<Record<string, unknown>>): boolean => {
  const bin = manifest['bin'];
  if (typeof bin === 'string') return bin.trim().length > 0;
  if (!isRecord(bin)) return false;

  return Object.values(bin).some((entry) => typeof entry === 'string' && entry.trim().length > 0);
};

const stripComments = (source: string): string =>
  source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(?<!:)\/\/.*$/gm, '');

const scanFileForNodeImports = (filePath: string, found: Set<string>): void => {
  const cleaned = stripComments(fs.readFileSync(filePath, 'utf8'));
  for (const match of cleaned.matchAll(NODE_SPECIFIER_RE)) {
    const spec = match[1];
    if (spec) found.add(spec);
  }
};

const walkSourceDir = (dir: string, found: Set<string>): void => {
  const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (!SKIP_SRC_DIRS.has(entry.name)) walkSourceDir(path.join(dir, entry.name), found);
      continue;
    }

    if (!entry.isFile() || entry.name.endsWith(DTS_EXTENSION) || isTestFileName(entry.name)) continue;
    if (SOURCE_FILE_EXT_RE.test(entry.name)) scanFileForNodeImports(path.join(dir, entry.name), found);
  }
};

const collectNodeProtocolImports = (pkgDir: string): readonly string[] => {
  const srcDir = path.join(pkgDir, 'src');
  if (!fs.existsSync(srcDir) || !fs.statSync(srcDir).isDirectory()) return [];

  const found = new Set<string>();
  walkSourceDir(srcDir, found);
  return [...found].sort((a, b) => a.localeCompare(b));
};

/** Classifies a package into Class C (`private: true`), Class B (`bin`/`gypfile`/`node:*`), or Class A (browser/isomorphic). */
export const classifyPackageRuntime = (
  pkgDir: string,
  manifest: Readonly<Record<string, unknown>>,
): PackageRuntimeClassification => {
  const hasBin = hasDeclaredBin(manifest);
  const hasGypfile = manifest['gypfile'] === true;

  if (manifest['private'] === true) {
    return {
      runtimeClass: 'class-c-private',
      hasBin,
      hasGypfile,
      nodeProtocolImports: [],
    };
  }

  const nodeProtocolImports = collectNodeProtocolImports(pkgDir);
  const runtimeClass: PackageRuntimeClass =
    hasBin || hasGypfile || nodeProtocolImports.length > 0 ? 'class-b-node' : 'class-a-browser';

  return {
    runtimeClass,
    hasBin,
    hasGypfile,
    nodeProtocolImports,
  };
};
