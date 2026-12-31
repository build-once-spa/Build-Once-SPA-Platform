import type { RfcRuleTier, RfcScoreFinding } from '#rfc/types/score.ts';
import type { NormalizedDiagnostic, PolyglotDiagnosticSeverity } from './types.ts';
import type { SarifIngestOptions } from '../types.ts';

/** Closed-world registry of normalized polyglot diagnostic severities. */
export const POLYGLOT_DIAGNOSTIC_SEVERITY: Readonly<Record<'ERROR' | 'WARNING' | 'NOTE', PolyglotDiagnosticSeverity>> = {
  ERROR: 'error',
  WARNING: 'warning',
  NOTE: 'note',
} as const;

const DEFAULT_INGEST_DOC_URL = 'https://docs.oasis-open.org/sarif/sarif/v2.1.0/sarif-v2.1.0.html';

const mapSeverityToRfcTier = (
  severity: PolyglotDiagnosticSeverity,
  defaultWeight: number,
  warnOnly: boolean,
): { readonly tier: RfcRuleTier; readonly blocking: boolean; readonly penalty: number } => {
  if (severity === POLYGLOT_DIAGNOSTIC_SEVERITY.ERROR) {
    return { tier: 'MUST', blocking: !warnOnly, penalty: defaultWeight };
  }
  if (severity === POLYGLOT_DIAGNOSTIC_SEVERITY.NOTE) {
    return { tier: 'MAY', blocking: false, penalty: 0 };
  }

  return { tier: 'SHOULD', blocking: false, penalty: Math.min(defaultWeight, 4) };
};

/** Converts normalized polyglot diagnostics into `RfcScoreFinding` entries. */
export const diagnosticsToRfcScoreFindings = (
  diagnostics: readonly NormalizedDiagnostic[],
  options: SarifIngestOptions = {},
): readonly RfcScoreFinding[] => {
  const rfc = options.rfc ?? 'RFC-001';
  const section = options.section ?? '§10.5';
  const defaultWeight = options.defaultWeight ?? 10;
  const warnOnly = Boolean(options.warnOnly);

  return diagnostics.map((diag) => {
    const severity = mapSeverityToRfcTier(diag.severity, defaultWeight, warnOnly);
    return {
      ruleId: `${diag.tool}:${diag.ruleId}`,
      rfc,
      section,
      tier: severity.tier,
      engine: 'pattern',
      blocking: severity.blocking,
      file: diag.file,
      line: Math.max(1, diag.line),
      message: `[${diag.tool}] ${diag.message}`,
      why: diag.why ?? `External static analyzer (${diag.tool}) finding ingested into governance scorecard.`,
      fixSuggestion: diag.fixSuggestion ?? `Resolve ${diag.ruleId} reported by ${diag.tool} at ${diag.file}:${Math.max(1, diag.line)}.`,
      docUrl: diag.helpUri ?? DEFAULT_INGEST_DOC_URL,
      penalty: severity.penalty,
    };
  });
};
