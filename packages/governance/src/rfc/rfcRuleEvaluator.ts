import { collectComplianceFiles } from './rfcComplianceFiles.ts';
import {
  classifyAstViolation,
  isLineAllowed,
  matchesGlobPatterns,
  parseViolationLocation,
} from './rfcRuleMatcher.ts';
import { createRfcFindingFromRule } from './score/rfcFindingFactory.ts';
import type { RfcRuleSpec, RfcScoreFinding } from './types/score.ts';

export {
  classifyAstViolation,
  collectComplianceFiles,
  isLineAllowed,
  matchesGlobPatterns,
  parseViolationLocation,
};

const withExamplesRef = (finding: RfcScoreFinding, rule: RfcRuleSpec): RfcScoreFinding =>
  rule.examplesRef ? { ...finding, examplesRef: rule.examplesRef } : finding;

/** Evaluates one `file-metric` or `pattern` manifest rule against a single file's contents. */
export const evaluateNonAstRuleOnFile = (
  rule: RfcRuleSpec,
  relPath: string,
  content: string,
  warnOnly: boolean,
): RfcScoreFinding[] => {
  if (!matchesGlobPatterns(relPath, rule.appliesTo, rule.exclude)) return [];

  if (rule.engine === 'file-metric' && rule.metric === 'max-loc' && rule.threshold) {
    const loc = content.split('\n').length;
    if (loc <= rule.threshold) return [];

    return [
      withExamplesRef(
        createRfcFindingFromRule({
          rule,
          file: relPath,
          line: rule.threshold + 1,
          message: `${relPath} has ${loc} LOC (exceeds ${rule.threshold} LOC ${rule.tier} limit).`,
          warnOnly,
        }),
        rule,
      ),
    ];
  }

  if (rule.engine === 'file-metric' && rule.metric === 'max-words' && rule.threshold) {
    const trimmed = content.trim();
    const words = trimmed === '' ? 0 : trimmed.split(/\s+/).length;
    if (words <= rule.threshold) return [];

    return [
      withExamplesRef(
        createRfcFindingFromRule({
          rule,
          file: relPath,
          line: 1,
          message: `${relPath} has ${words} words (exceeds ${rule.threshold} words ${rule.tier} limit).`,
          warnOnly,
        }),
        rule,
      ),
    ];
  }

  if (rule.engine === 'pattern' && rule.pattern) {
    const findings: RfcScoreFinding[] = [];
    const regex = new RegExp(rule.pattern, 'gm');
    const lines = content.split('\n');

    for (let i = 0; i < lines.length; i += 1) {
      regex.lastIndex = 0;
      if (!regex.test(lines[i] ?? '')) continue;
      if (isLineAllowed(rule.id, lines[i - 1])) continue;

      findings.push(
        withExamplesRef(
          createRfcFindingFromRule({
            rule,
            file: relPath,
            line: i + 1,
            message: `${rule.title} matched on line ${i + 1}.`,
            warnOnly,
          }),
          rule,
        ),
      );
    }

    return findings;
  }

  return [];
};
