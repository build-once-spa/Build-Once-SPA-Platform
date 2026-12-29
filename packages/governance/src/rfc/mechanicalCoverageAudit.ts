import { REGISTERED_AST_RULE_KEYS } from './rfcRuleMatcher.ts';
import type { RfcManifest, RfcRuleEngine } from './types/score.ts';

const SUPPORTED_NON_AST_MECHANICAL_ENGINES: ReadonlySet<RfcRuleEngine> = new Set([
  'file-metric',
  'pattern',
  'graph',
]);

/** Single mechanical rule lacking a registered check in `@build-once-spa/governance`. */
export interface UncoveredMechanicalRule {
  readonly id: string;
  readonly rfc: string;
  readonly engine: RfcRuleEngine;
  readonly astRule: string | null;
  readonly reason: string;
}

/** Deterministic coverage report for mechanical vs semantic rules in `rfc-manifest.json`. */
export interface MechanicalCoverageAuditReport {
  readonly ok: boolean;
  readonly manifestVersion: string;
  readonly totalActive: number;
  readonly mechanicalTotal: number;
  readonly astTotal: number;
  readonly semanticTotal: number;
  readonly coveredMechanical: number;
  readonly coverageRatio: number;
  readonly byEngine: Readonly<Record<string, number>>;
  readonly uncoveredRules: readonly UncoveredMechanicalRule[];
}

/**
 * Audits active rules in `rfc-manifest.json`, flagging any `mechanical` / `astRule`
 * entry that lacks a registered AST lint check in `@build-once-spa/governance`.
 */
export const auditMechanicalRuleCoverage = (
  manifest: RfcManifest,
  registeredChecks: ReadonlySet<string> = REGISTERED_AST_RULE_KEYS,
): MechanicalCoverageAuditReport => {
  const activeRules = manifest.rules.filter((rule) => rule.lifecycle !== 'deprecated');
  const byEngine: Record<string, number> = {};
  const uncoveredRules: UncoveredMechanicalRule[] = [];

  let mechanicalTotal = 0;
  let astTotal = 0;
  let semanticTotal = 0;
  let coveredMechanical = 0;

  for (const rule of activeRules) {
    byEngine[rule.engine] = (byEngine[rule.engine] ?? 0) + 1;

    if (rule.engine === 'semantic') {
      semanticTotal += 1;
      continue;
    }

    mechanicalTotal += 1;
    if (rule.engine === 'ast' || rule.astRule !== undefined) {
      if (rule.engine === 'ast') astTotal += 1;
      const key = rule.astRule?.trim() ?? '';

      if (!key) {
        uncoveredRules.push({
          id: rule.id,
          rfc: rule.rfc,
          engine: rule.engine,
          astRule: null,
          reason: 'AST rule is missing `astRule` identifier.',
        });
      } else if (!registeredChecks.has(key)) {
        uncoveredRules.push({
          id: rule.id,
          rfc: rule.rfc,
          engine: rule.engine,
          astRule: key,
          reason: `Unregistered astRule "${key}" in @build-once-spa/governance.`,
        });
      } else {
        coveredMechanical += 1;
      }

      continue;
    }

    if (SUPPORTED_NON_AST_MECHANICAL_ENGINES.has(rule.engine)) {
      coveredMechanical += 1;
    } else {
      uncoveredRules.push({
        id: rule.id,
        rfc: rule.rfc,
        engine: rule.engine,
        astRule: null,
        reason: `Unsupported mechanical engine "${rule.engine}".`,
      });
    }
  }

  const coverageRatio = mechanicalTotal === 0 ? 1 : Number((coveredMechanical / mechanicalTotal).toFixed(4));

  return {
    ok: uncoveredRules.length === 0,
    manifestVersion: manifest.version,
    totalActive: activeRules.length,
    mechanicalTotal,
    astTotal,
    semanticTotal,
    coveredMechanical,
    coverageRatio,
    byEngine,
    uncoveredRules,
  };
};

/** Formats a `MechanicalCoverageAuditReport` into concise human-readable text. */
export const formatMechanicalCoverageReport = (report: MechanicalCoverageAuditReport): string => {
  const pct = (report.coverageRatio * 100).toFixed(1);
  const header = `audit-mechanical (${report.manifestVersion}): ${report.coveredMechanical}/${report.mechanicalTotal} mechanical covered (${pct}%), ${report.semanticTotal} semantic, ${report.totalActive} active total`;
  if (report.uncoveredRules.length === 0) return header;

  const lines = report.uncoveredRules.map((u) => `  UNCOVERED ${u.id} (${u.rfc}, engine=${u.engine}): ${u.reason}`);
  return [header, ...lines].join('\n');
};
