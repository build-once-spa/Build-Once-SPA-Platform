import type * as TsModule from 'typescript';
import type { ResolvedLintUpwardImportDepthConfig } from '#config/types/encapsulationPolicy.ts';
import { checkSubpathAbsoluteImports, type SubpathImportsCheckOptions } from '#lint/v249/subpathImportsCheck.ts';
import { ENCAPSULATION_MODES, ENCAPSULATION_RULE_IDS } from './constants.ts';
import { resolveTargetTsFiles } from './newFilesResolver.ts';

/** Checks upward relative traversal depth (`../` segments) against `policy.maxDepth`. */
export const checkUpwardImportDepth = (
  ts: typeof TsModule,
  rootDir: string,
  candidateTsFiles: readonly string[],
  policy: ResolvedLintUpwardImportDepthConfig,
  options?: Pick<SubpathImportsCheckOptions, 'allowedFiles' | 'allowedDirs' | 'skipDirs'>,
): { readonly warnings: readonly string[]; readonly violations: readonly string[] } => {
  if (policy.mode === ENCAPSULATION_MODES.OFF) return { warnings: [], violations: [] };

  const targets = resolveTargetTsFiles(rootDir, candidateTsFiles, policy);
  if (targets.length === 0) return { warnings: [], violations: [] };

  const hits = checkSubpathAbsoluteImports(ts, rootDir, targets, {
    maxRelativeDepth: policy.maxDepth,
    forbidTsConfigPaths: false,
    ...(options?.allowedFiles ? { allowedFiles: options.allowedFiles } : {}),
    ...(options?.allowedDirs ? { allowedDirs: options.allowedDirs } : {}),
    ...(options?.skipDirs ? { skipDirs: options.skipDirs } : {}),
  })
    .filter((hit) => hit.includes('exceeds depth'))
    .map((hit) => hit.replace('RFC-001-SUBPATH-ABSOLUTE-IMPORTS', ENCAPSULATION_RULE_IDS.UPWARD_IMPORT_DEPTH));

  return policy.mode === ENCAPSULATION_MODES.WARN
    ? { warnings: hits, violations: [] }
    : { warnings: [], violations: hits };
};
