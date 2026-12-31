import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';
import type { ResolvedLintZeroDepSharedContractsConfig } from './types.ts';
import { checkContractSourceAst, collectContractSourceFiles } from './contractAstChecks.ts';
import { checkContractPackageManifest, discoverContractPackages } from './contractPackageDiscovery.ts';

/** Result returned by `checkZeroDepSharedContracts`. */
export interface ZeroDepContractsCheckResult {
  readonly warnings: readonly string[];
  readonly violations: readonly string[];
  readonly packagesChecked: number;
}

/** Validates `RFC-001-ZERO-DEP-SHARED-CONTRACTS` across discovered Wave-0 contract packages. */
export const checkZeroDepSharedContracts = (
  ts: typeof TsModule,
  rootDir: string,
  config: ResolvedLintZeroDepSharedContractsConfig,
): ZeroDepContractsCheckResult => {
  if (config.mode === 'off') {
    return { warnings: [], violations: [], packagesChecked: 0 };
  }

  const packages = discoverContractPackages(rootDir, config.contractPackages);
  const hits: string[] = [];

  for (const pkg of packages) {
    hits.push(...checkContractPackageManifest(pkg));
    for (const filePath of collectContractSourceFiles(pkg.dir)) {
      const relPath = path.relative(rootDir, filePath).replace(/\\/g, '/');
      const text = fs.readFileSync(filePath, 'utf8');
      const sf = ts.createSourceFile(filePath, text, ts.ScriptTarget.Latest, true);
      hits.push(...checkContractSourceAst(ts, sf, relPath));
    }
  }

  return config.mode === 'warn'
    ? { warnings: hits, violations: [], packagesChecked: packages.length }
    : { warnings: [], violations: hits, packagesChecked: packages.length };
};
