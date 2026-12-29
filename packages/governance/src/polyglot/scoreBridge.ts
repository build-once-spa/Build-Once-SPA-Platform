import fs from 'node:fs';
import path from 'node:path';
import type { RfcScoreFinding, RfcScoreOptions } from '../rfc/types/score.ts';
import { loadExternalSarifFiles } from './sarifIngest.ts';
import { resolveTargetSpec } from './targetMatrix.ts';
import { evaluatePolyglotTyping } from './typingTopology.ts';

/** Runs polyglot `[0, 1]` typing topology rules and ingests external SARIF 2.1.0 findings for `runRfcScore`. */
export const evaluatePolyglotAndSarifFindings = (
  targetFiles: readonly string[],
  options: RfcScoreOptions,
  warnOnly: boolean,
): { readonly findings: readonly RfcScoreFinding[]; readonly sarifFindingsCount: number } => {
  const findings: RfcScoreFinding[] = [];
  const shouldRunPolyglot =
    options.typingStrictness !== undefined ||
    (options.target !== undefined && resolveTargetSpec(options.target).language !== 'typescript');

  if (shouldRunPolyglot) {
    const changedSet = options.changedFiles ? new Set(options.changedFiles) : null;
    const inputs = targetFiles
      .map((relPath) => {
        const full = path.join(options.rootDir, relPath);
        if (!fs.existsSync(full) || fs.statSync(full).isDirectory()) return null;

        return {
          relPath,
          content: fs.readFileSync(full, 'utf8'),
          isChangedFile: changedSet ? changedSet.has(relPath) : !options.allFiles,
        };
      })
      .filter((item): item is { relPath: string; content: string; isChangedFile: boolean } => item !== null);

    findings.push(...evaluatePolyglotTyping(inputs, options.target, options.typingStrictness, warnOnly).findings);
  }

  const sarifFindings =
    options.sarifIn && options.sarifIn.length > 0
      ? loadExternalSarifFiles(options.rootDir, options.sarifIn, { warnOnly })
      : [];

  return { findings: [...findings, ...sarifFindings], sarifFindingsCount: sarifFindings.length };
};
