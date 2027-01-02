import { DTS_EXTENSION } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';
import type { ResolvedLintUnusedSymbolsConfig } from '#config/types/encapsulationPolicy.ts';
import { BARREL_INDEX_FILE } from '#lint/lintPathUtils.ts';
import { ENCAPSULATION_MODES, ENCAPSULATION_RULE_IDS } from './constants.ts';
import { resolveTargetTsFiles } from './newFilesResolver.ts';
import { buildWorkspacePackageMap, collectPackageEntrypoints } from './specifierResolver.ts';
import {
  collectDeclaredExports,
  recordConsumerRefs,
  type DeclaredExportSymbol,
} from './unusedExportsHelpers.ts';

export { collectDeclaredExports, type DeclaredExportSymbol };

const shouldSkipExportTarget = (relPath: string, absPath: string, entrypoints: ReadonlySet<string>, policy: ResolvedLintUnusedSymbolsConfig): boolean => {
  const base = path.basename(relPath);
  if (relPath.endsWith(DTS_EXTENSION) || relPath.includes('__tests__') || relPath.startsWith('tests/') || relPath.includes('.test.')) return true;
  if (policy.excludeBarrels && (base === BARREL_INDEX_FILE || base === 'index.mts')) return true;

  if (base === 'main.ts' || base === 'cli.ts' || relPath.endsWith('.config.ts')) return true;
  if (policy.excludeEntrypoints && entrypoints.has(absPath)) return true;
  return policy.allowlist.some((p) => (p.endsWith('*') ? relPath.startsWith(p.slice(0, -1)) : relPath === p));
};

/** Detects exports with zero production consumers, explicitly calling out test-only exports (`RFC-001-NO-UNUSED-EXPORTS`). */
export const checkUnusedExports = (
  ts: typeof TsModule,
  rootDir: string,
  allTsFiles: readonly string[],
  policy: ResolvedLintUnusedSymbolsConfig,
): { readonly warnings: readonly string[]; readonly violations: readonly string[] } => {
  if (policy.mode === ENCAPSULATION_MODES.OFF || !policy.checkUnusedExports) return { warnings: [], violations: [] };
  const resolvedRoot = path.resolve(rootDir);
  const targets = resolveTargetTsFiles(resolvedRoot, allTsFiles, policy);
  if (targets.length === 0) return { warnings: [], violations: [] };

  const workspacePkgs = buildWorkspacePackageMap(resolvedRoot);
  const entrypoints = collectPackageEntrypoints(workspacePkgs);
  const prodRefs = new Map<string, Set<string>>();
  const testRefs = new Map<string, Set<string>>();
  const parsedTargets = new Map<string, TsModule.SourceFile>();
  const targetSet = new Set(targets);

  for (const rawFile of allTsFiles) {
    const absPath = path.resolve(resolvedRoot, rawFile);
    const relPath = path.relative(resolvedRoot, absPath).replace(/\\/g, '/');
    const sf = ts.createSourceFile(absPath, fs.readFileSync(absPath, 'utf8'), ts.ScriptTarget.Latest, true);
    if (targetSet.has(absPath)) parsedTargets.set(absPath, sf);
    const isTest = relPath.includes('__tests__') || relPath.startsWith('tests/') || relPath.includes('.test.');
    recordConsumerRefs(ts, sf, absPath, resolvedRoot, workspacePkgs, isTest ? testRefs : prodRefs);
  }

  const hits: string[] = [];
  for (const [absPath, sf] of parsedTargets) {
    const relPath = path.relative(resolvedRoot, absPath).replace(/\\/g, '/');
    if (shouldSkipExportTarget(relPath, absPath, entrypoints, policy)) continue;
    const prodSet = prodRefs.get(absPath);
    const testSet = testRefs.get(absPath);

    for (const exp of collectDeclaredExports(ts, sf)) {
      const usedInProd = Boolean(prodSet?.has('*') || prodSet?.has(exp.name));
      const usedInTests = Boolean(testSet?.has('*') || testSet?.has(exp.name));
      if (policy.includeTestsAsConsumers ? (usedInProd || usedInTests) : usedInProd) continue;

      hits.push(
        usedInTests
          ? `${relPath}:${exp.line}: test-only export "${exp.name}" is imported only by tests; unexport and test through the module's public entry (${ENCAPSULATION_RULE_IDS.NO_UNUSED_EXPORTS})`
          : `${relPath}:${exp.line}: unused export "${exp.name}" is not imported by any non-test module or barrel; unexport to tighten encapsulation (${ENCAPSULATION_RULE_IDS.NO_UNUSED_EXPORTS})`,
      );
    }
  }

  return policy.mode === ENCAPSULATION_MODES.WARN ? { warnings: hits, violations: [] } : { warnings: [], violations: hits };
};
