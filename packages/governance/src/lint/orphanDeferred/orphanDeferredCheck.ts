import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';
import { collectTsFiles } from '../lintPathUtils.ts';
import {
  collectImportSpecifiers,
  detectGenericDeferredBucket,
  findNearestPackageImports,
  resolveImportTarget,
  type PackageImportsInfo,
} from './orphanDeferredGraph.ts';
import { ORPHAN_DEFERRED_MODE, ORPHAN_DEFERRED_RULE_ID } from '#config/defaults/orphanDeferredDefaults.ts';
import type { OrphanDeferredCheckResult, ResolvedLintOrphanDeferredConfig } from './types.ts';

const TEST_FILE_RE = /(?:^|\/)(?:__tests__|__fixtures__|__mocks__|tests)\/|\.(?:test|spec|stories)\.[cm]?[jt]sx?$|\.d\.ts$/;

const isTestOrDeclPath = (relPath: string): boolean => TEST_FILE_RE.test(relPath);

const isInSrcScope = (relPath: string): boolean =>
  relPath.startsWith('src/') || relPath.includes('/src/');

const isDeferredDirFile = (relPath: string, deferredDirNames: readonly string[]): boolean => {
  const parts = relPath.split('/');
  const dirSet = new Set(deferredDirNames);
  return parts.slice(0, -1).some((seg) => dirSet.has(seg));
};

const collectExplicitDeferredTargets = (
  allFiles: readonly string[],
  rootDir: string,
  prefixes: readonly string[],
  pkgCache: Map<string, PackageImportsInfo | null>,
): Set<string> => {
  const targets = new Set<string>();

  for (const file of allFiles) {
    const pkg = findNearestPackageImports(path.dirname(file), rootDir, pkgCache);
    if (!pkg) continue;

    for (const [key, target] of Object.entries(pkg.imports)) {
      if (!prefixes.some((p) => key.startsWith(p)) || key.includes('*')) continue;

      const resolved = path.resolve(pkg.dir, target);
      if (fs.existsSync(resolved)) targets.add(resolved);
    }
  }

  return targets;
};

const addCaller = (map: Map<string, Set<string>>, target: string, caller: string): void => {
  const set = map.get(target) ?? new Set<string>();
  set.add(caller);
  map.set(target, set);
};

/**
 * Flags modules under deferred boundaries (`deferred/` or `#deferred/*`) that have 0 non-test
 * production callers in `src/` or live in a generic `deferred/` lifecycle bucket (`ORPHAN_DEFERRED_MODULE`).
 */
export const checkOrphanDeferredModules = (
  ts: typeof TsModule,
  rootDir: string,
  config: ResolvedLintOrphanDeferredConfig,
  skipDirs: ReadonlySet<string>,
  precollectedFiles?: readonly string[],
): OrphanDeferredCheckResult => {
  if (config.mode === ORPHAN_DEFERRED_MODE.OFF) return {
    warnings: [],
    violations: [],
    filesChecked: 0,
  };

  const allFiles = precollectedFiles ?? collectTsFiles(rootDir, skipDirs);
  const allowedSet = new Set(config.allowedFiles.map((f) => f.replace(/\\/g, '/')));
  const pkgCache = new Map<string, PackageImportsInfo | null>();
  const explicitTargets = collectExplicitDeferredTargets(allFiles, rootDir, config.deferredSubpathPrefixes, pkgCache);

  const prodCallers = new Map<string, Set<string>>();
  const testCallers = new Map<string, Set<string>>();
  const deferredViaSubpath = new Set<string>();

  for (const file of allFiles) {
    const relPath = path.relative(rootDir, file).replace(/\\/g, '/');
    const isTest = isTestOrDeclPath(relPath);
    const sf = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);

    for (const spec of collectImportSpecifiers(ts, sf)) {
      const target = resolveImportTarget(file, spec, rootDir, pkgCache);
      if (!target) continue;

      if (config.deferredSubpathPrefixes.some((p) => spec.startsWith(p))) deferredViaSubpath.add(target);
      if (!isTest && isInSrcScope(relPath)) addCaller(prodCallers, target, relPath);
      else if (isTest) addCaller(testCallers, target, relPath);
    }
  }

  const hits: string[] = [];

  for (const file of allFiles) {
    const absFile = path.resolve(file);
    const relPath = path.relative(rootDir, absFile).replace(/\\/g, '/');
    if (isTestOrDeclPath(relPath) || allowedSet.has(relPath)) continue;

    const isDeferred = isDeferredDirFile(relPath, config.deferredDirNames) || explicitTargets.has(absFile) || deferredViaSubpath.has(absFile);
    if (!isDeferred) continue;

    const genericBucket = config.flagGenericDeferredBucket ? detectGenericDeferredBucket(relPath, config.deferredDirNames) : null;
    if (genericBucket) {
      hits.push(`${relPath}:1: deferred module lives in generic "${genericBucket}/" lifecycle bucket instead of a domain-owned module (${ORPHAN_DEFERRED_RULE_ID})`);
      continue;
    }

    if ((prodCallers.get(absFile)?.size ?? 0) === 0) {
      const testCount = testCallers.get(absFile)?.size ?? 0;
      const testNote = testCount > 0 ? ` (referenced only by ${testCount} test file${testCount === 1 ? '' : 's'})` : '';
      hits.push(`${relPath}:1: deferred module has 0 non-test production callers in src/${testNote} (${ORPHAN_DEFERRED_RULE_ID})`);
    }
  }

  return config.mode === ORPHAN_DEFERRED_MODE.WARN
    ? { warnings: hits, violations: [], filesChecked: allFiles.length }
    : { warnings: [], violations: hits, filesChecked: allFiles.length };
};
