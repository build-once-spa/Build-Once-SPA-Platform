import { DTS_EXTENSION } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';
import type { ResolvedLintGranularImportsConfig } from '#config/types/encapsulationPolicy.ts';
import { ENCAPSULATION_MODES } from '#lint/encapsulation/constants.ts';
import { resolveTargetTsFiles } from '#lint/encapsulation/newFilesResolver.ts';
import { buildWorkspacePackageMap, type WorkspacePackageEntry } from '#lint/encapsulation/specifierResolver.ts';
import { checkNamespaceAndReexportInFile } from './namespaceAndReexportCheck.ts';
import { checkPreferSubpathInFile } from './preferSubpathCheck.ts';
import { checkSelfBarrelImportsInFile } from './selfBarrelCheck.ts';
import { checkStrictTypeOnlyImportsInFile } from './strictTypeImportCheck.ts';
import { createSubpathLookupCache } from './subpathLookup.ts';
import {
  checkInternalBarrelImportsInFile,
  checkUndeclaredBarrelFile,
  type OwningPackageExports,
} from './undeclaredBarrelCheck.ts';

const isAllowlisted = (relPath: string, allowlist: readonly string[]): boolean => {
  return allowlist.some((entry) => {
    if (entry.endsWith('/**')) return relPath.startsWith(entry.slice(0, -2));
    if (entry.endsWith('*')) return relPath.startsWith(entry.slice(0, -1));
    return relPath === entry;
  });
};

/** Runs all enabled granular subpath import, namespace/re-export, type-only import, and self/internal-barrel AST checks. */
export const runGranularImportsChecks = (
  ts: typeof TsModule,
  rootDir: string,
  allTsFiles: readonly string[],
  policy: ResolvedLintGranularImportsConfig,
  workspacePkgs?: ReadonlyMap<string, WorkspacePackageEntry>,
): { readonly warnings: readonly string[]; readonly violations: readonly string[] } => {
  if (policy.mode === ENCAPSULATION_MODES.OFF) return { warnings: [], violations: [] };

  const resolvedRoot = path.resolve(rootDir);
  const targets = resolveTargetTsFiles(resolvedRoot, allTsFiles, policy);
  if (targets.length === 0) return { warnings: [], violations: [] };

  const pkgs = workspacePkgs ?? buildWorkspacePackageMap(resolvedRoot);
  const cache = createSubpathLookupCache();
  const ownerCache = new Map<string, OwningPackageExports | null>();
  const hits: string[] = [];

  for (const absPath of targets) {
    const relPath = path.relative(resolvedRoot, absPath).replace(/\\/g, '/');
    if (relPath.endsWith(DTS_EXTENSION) || isAllowlisted(relPath, policy.allowlist)) continue;

    if (policy.checkNoUndeclaredBarrelFile) {
      hits.push(...checkUndeclaredBarrelFile(absPath, relPath, resolvedRoot, ownerCache));
    }

    const sf = ts.createSourceFile(absPath, fs.readFileSync(absPath, 'utf8'), ts.ScriptTarget.Latest, true);

    if (policy.checkPreferSubpath) {
      hits.push(...checkPreferSubpathInFile(ts, sf, relPath, absPath, resolvedRoot, pkgs, cache));
    }
    if (policy.checkNoNamespaceImport || policy.checkNoWildcardReexport) {
      hits.push(...checkNamespaceAndReexportInFile(ts, sf, relPath, policy));
    }

    if (policy.checkStrictTypeOnlyImports) {
      hits.push(...checkStrictTypeOnlyImportsInFile(ts, sf, relPath));
    }
    if (policy.checkNoSelfBarrelImport) {
      hits.push(...checkSelfBarrelImportsInFile(ts, sf, relPath, absPath));
    }
    if (policy.checkNoInternalBarrelImport) {
      hits.push(...checkInternalBarrelImportsInFile(ts, sf, relPath, absPath, resolvedRoot, ownerCache));
    }
  }

  return policy.mode === ENCAPSULATION_MODES.WARN ? { warnings: hits, violations: [] } : { warnings: [], violations: hits };
};
