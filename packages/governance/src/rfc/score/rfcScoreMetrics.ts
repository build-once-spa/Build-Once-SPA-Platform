import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_RFC_DOC_URLS } from '#config/defaults/governanceDefaults.ts';
import { detectDependencyCycles } from '../rfcCycleCheck.ts';
import { validateProductSpecContract } from '../rfcProductSpecCheck.ts';
import { matchesGlobPatterns } from '../rfcRuleEvaluator.ts';
import { formatRfcScoreMarkdown, formatRfcScoreSarif } from './rfcScoreFormatters.ts';
import { createRfcFinding, createRfcFindingFromRule } from './rfcFindingFactory.ts';
import { RFC_RULE_TIER } from './rfcRuleTierEnums.ts';
import type {
  RfcBreakdownEntry,
  RfcRuleSpec,
  RfcScoreFinding,
  RfcScoreOptions,
  RfcScoreReport,
} from '../types/score.ts';

const RFC005_DOC_URL = DEFAULT_RFC_DOC_URLS.rfc005ProductSpec;

/** Computes capped deterministic penalty points across non-semantic compliance findings. */
export const computeDeterministicPenalty = (
  findings: readonly RfcScoreFinding[],
  rulesById: ReadonlyMap<string, RfcRuleSpec>,
): number => {
  const byRule = new Map<string, number>();

  for (const f of findings) {
    if (f.engine === 'semantic') continue;

    const rule = rulesById.get(f.ruleId);
    const cap = (rule?.weight ?? f.penalty) * 2;
    const next = Math.min(cap, (byRule.get(f.ruleId) ?? 0) + f.penalty);
    byRule.set(f.ruleId, next);
  }

  let total = 0;
  for (const value of byRule.values()) total += value;
  return total;
};

/** Aggregates deterministic findings and penalties grouped by RFC identifier. */
export const buildRfcBreakdown = (
  rules: readonly RfcRuleSpec[],
  findings: readonly RfcScoreFinding[],
): readonly RfcBreakdownEntry[] => {
  const rfcNames = [
    ...new Set([
      ...rules.map((r) => r.rfc),
      ...findings.filter((f) => f.engine !== 'semantic').map((f) => f.rfc),
    ]),
  ].sort();

  return rfcNames.map((rfc) => {
    const rfcRules = rules.filter((r) => r.rfc === rfc);
    const rfcFindings = findings.filter((f) => f.rfc === rfc && f.engine !== 'semantic');
    const ruleMap = new Map(rfcRules.map((r) => [r.id, r]));

    return {
      rfc,
      rulesEvaluated: rfcRules.length,
      mustFindings: rfcFindings.filter((f) => f.tier === RFC_RULE_TIER.MUST).length,
      shouldFindings: rfcFindings.filter((f) => f.tier !== RFC_RULE_TIER.MUST).length,
      penalty: computeDeterministicPenalty(rfcFindings, ruleMap),
    };
  });
};

/** Evaluates workspace and module dependency graph cycle rules when applicable to target files. */
export const evaluateGraphCycleFindings = (
  rules: readonly RfcRuleSpec[],
  targetFiles: readonly string[],
  options: RfcScoreOptions,
  warnOnly: boolean,
): readonly RfcScoreFinding[] => {
  const graphRule = rules.find((r) => r.engine === 'graph' && r.graphRule === 'no-cycles');
  if (!graphRule || !targetFiles.some((f) => matchesGlobPatterns(f, graphRule.appliesTo, graphRule.exclude))) {
    return [];
  }

  return detectDependencyCycles(options.rootDir, options.skipDirs).map((cycle) => ({
    ...createRfcFindingFromRule({
      rule: graphRule,
      engine: 'graph',
      file: cycle.file,
      line: 1,
      message: `Circular ${cycle.scope} dependency detected: ${cycle.cycle.join(' -> ')}`,
      warnOnly,
    }),
    ...(graphRule.examplesRef ? { examplesRef: graphRule.examplesRef } : {}),
  }));
};

/** Converts opt-in RFC-005 contract violations into deterministic `RfcScoreFinding` entries (0ms skip when absent). */
export const evaluateProductSpecFindings = (
  rootDir: string,
  warnOnly: boolean,
  specPath?: string,
): readonly RfcScoreFinding[] => {
  const result = validateProductSpecContract(rootDir, specPath ? { specPath } : undefined);
  if (result.skipped || result.ok) return [];

  return result.violations.map((v) =>
    createRfcFinding({
      ruleId: v.ruleId, rfc: 'RFC-005', section: '§3.1', tier: RFC_RULE_TIER.MUST, engine: 'pattern', blocking: !warnOnly,
      file: result.specPath, line: 1, message: v.message, penalty: 15, docUrl: RFC005_DOC_URL,
      why: 'Opted-in RFC-005 thin product contracts must stay schema-valid and 1:1 bound to real executable tests.',
      fixSuggestion: 'Fix spec/product-spec.json schemaVersion/invariants and ensure every blocking testFile contains its testTag.',
    }),
  );
};

/** Writes optional Markdown and SARIF scorecard artifacts configured in `RfcScoreOptions`. */
export const writeRfcScoreArtifacts = (report: RfcScoreReport, options: RfcScoreOptions): void => {
  if (options.markdownOut) {
    const outPath = path.resolve(options.rootDir, options.markdownOut);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, `${formatRfcScoreMarkdown(report)}\n`, 'utf8');
  }

  if (options.sarifOut) {
    const outPath = path.resolve(options.rootDir, options.sarifOut);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, formatRfcScoreSarif(report), 'utf8');
  }
};
