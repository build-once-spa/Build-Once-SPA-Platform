import { INVARIANT_RATCHET_MODE } from '@build-once-spa/contracts/governance';
import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';
import {
  extractNonTrivialDefaults,
  isConfigDefaultsTargetFile,
  resolveOwningPackage,
  type PackageOwnerInfo,
} from './configDefaultsExtractor.ts';
import type { ConfigDefaultsCheckResult, ResolvedLintConfigDefaultsConfig } from './types.ts';

const DEFAULT_SKIP_DIRS = new Set([
  'node_modules',
  'dist',
  'dist-lib',
  'dist-legacy',
  'dist-packages',
  'dist-workbench',
  '.git',
  'cdk.out',
  'coverage',
]);

interface FileHitRecord {
  readonly relPath: string;
  readonly line: number;
  readonly kind: string;
  readonly display: string;
}

interface PackageLiteralGroup {
  readonly pkgLabel: string;
  readonly files: Map<string, FileHitRecord>;
}

const collectFiles = (rootDir: string, skipDirs: ReadonlySet<string>): string[] => {
  const results: string[] = [];

  const walk = (dir: string): void => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (!skipDirs.has(entry.name)) walk(path.join(dir, entry.name));
        continue;
      }
      if (!entry.isFile()) continue;

      const fullPath = path.join(dir, entry.name);
      const rel = path.relative(rootDir, fullPath).replace(/\\/g, '/');
      if (isConfigDefaultsTargetFile(rel)) results.push(fullPath);
    }
  };

  walk(rootDir);
  return results;
};

/** Scans non-test `.ts` files per package for repeated non-trivial defaults (`no-repeated-config-defaults`). */
export const checkRepeatedConfigDefaults = (
  ts: typeof TsModule,
  rootDir: string,
  config: ResolvedLintConfigDefaultsConfig,
  skipDirs: ReadonlySet<string> = DEFAULT_SKIP_DIRS,
): ConfigDefaultsCheckResult => {
  if (config.mode === INVARIANT_RATCHET_MODE.OFF) return {
    warnings: [],
    violations: [],
    filesChecked: 0,
  };

  const allowed = new Set(config.allowedFiles.map((f) => f.replace(/\\/g, '/')));
  const files = collectFiles(rootDir, skipDirs).filter((f) => !allowed.has(path.relative(rootDir, f).replace(/\\/g, '/')));
  const pkgCache = new Map<string, PackageOwnerInfo>();
  const grouped = new Map<string, PackageLiteralGroup>();

  for (const filePath of files) {
    const relPath = path.relative(rootDir, filePath).replace(/\\/g, '/');
    const pkg = resolveOwningPackage(filePath, rootDir, pkgCache);
    const sf = ts.createSourceFile(filePath, fs.readFileSync(filePath, 'utf8'), ts.ScriptTarget.Latest, true);

    for (const occ of extractNonTrivialDefaults(ts, sf)) {
      const groupKey = `${pkg.pkgKey}::${occ.key}`;
      let group = grouped.get(groupKey);
      if (!group) {
        group = { pkgLabel: pkg.pkgLabel, files: new Map() };
        grouped.set(groupKey, group);
      }

      if (!group.files.has(relPath)) {
        group.files.set(relPath, {
          relPath,
          line: occ.line,
          kind: occ.kind,
          display: occ.display,
        });
      }
    }
  }

  const hits: string[] = [];
  for (const group of grouped.values()) {
    if (group.files.size < 2) continue;
    const records = [...group.files.values()];
    const first = records[0];
    if (!first) continue;
    const fileList = records.map((r) => `${r.relPath}:${r.line}`).join(', ');
    hits.push(
      `${first.relPath}:${first.line}: [no-repeated-config-defaults] Repeated ${first.kind} literal ${first.display} across ${records.length} files in "${group.pkgLabel}" (${fileList}); extract to a shared *Defaults.ts or *Constants.ts module.`,
    );
  }

  return config.mode === INVARIANT_RATCHET_MODE.WARN
    ? { warnings: hits, violations: [], filesChecked: files.length }
    : { warnings: [], violations: hits, filesChecked: files.length };
};
