import fs from 'node:fs';
import path from 'node:path';
import type { RfcScoreFinding } from '../rfc/types/score.ts';
import { diagnosticsToRfcScoreFindings, POLYGLOT_DIAGNOSTIC_SEVERITY } from './ingest/diagnosticsBridge.ts';
import { normalizeIngestPath } from './ingest/ingestSpecs.ts';
import type { NormalizedDiagnostic, PolyglotDiagnosticSeverity } from './ingest/types.ts';
import { parseSarifRuns, type SarifRuleDescriptor } from './sarifParser.ts';
import type { SarifIngestOptions } from './types.ts';

const toDiagnosticSeverity = (level: string | undefined): PolyglotDiagnosticSeverity => {
  const norm = (level ?? POLYGLOT_DIAGNOSTIC_SEVERITY.WARNING).toLowerCase();
  if (norm === POLYGLOT_DIAGNOSTIC_SEVERITY.ERROR) return POLYGLOT_DIAGNOSTIC_SEVERITY.ERROR;
  if (norm === POLYGLOT_DIAGNOSTIC_SEVERITY.NOTE || norm === 'none') return POLYGLOT_DIAGNOSTIC_SEVERITY.NOTE;
  return POLYGLOT_DIAGNOSTIC_SEVERITY.WARNING;
};

/** Parses standard SARIF 2.1.0 JSON output into unified `NormalizedDiagnostic` entries. */
export const parseSarifToNormalizedDiagnostics = (
  sarifJson: string | Record<string, unknown> | unknown,
  rootDir?: string,
): readonly NormalizedDiagnostic[] => {
  const parsed: unknown = typeof sarifJson === 'string' ? JSON.parse(sarifJson) : sarifJson;
  const runs = parseSarifRuns(parsed);
  const diagnostics: NormalizedDiagnostic[] = [];

  for (const run of runs) {
    const toolName = run.tool?.driver?.name?.trim() || 'external-sarif';
    const rulesById = new Map<string, SarifRuleDescriptor>();

    for (const rule of run.tool?.driver?.rules ?? []) {
      if (rule.id) rulesById.set(rule.id, rule);
    }

    for (const result of run.results ?? []) {
      const rawRuleId = result.ruleId?.trim() || 'SARIF-FINDING';
      const ruleMeta = rulesById.get(rawRuleId);
      const phys = result.locations?.[0]?.physicalLocation;
      const file = normalizeIngestPath(phys?.artifactLocation?.uri, rootDir);
      const line = Math.max(1, phys?.region?.startLine ?? 1);
      const message = result.message?.text?.trim() || `${toolName} reported ${rawRuleId}.`;

      diagnostics.push({
        tool: toolName,
        ruleId: rawRuleId,
        severity: toDiagnosticSeverity(result.level),
        file,
        line,
        message,
        ...(ruleMeta?.helpUri ? { helpUri: ruleMeta.helpUri } : {}),
        ...(ruleMeta?.shortDescription?.text
          ? { why: ruleMeta.shortDescription.text }
          : { why: `External static analyzer (${toolName}) finding ingested via SARIF 2.1.0.` }),
      });
    }
  }

  return diagnostics;
};

/** Parses standard SARIF 2.1.0 JSON output from mypy, pyright, ruff, roslyn, SpotBugs, gosec, or eslint. */
export const parseExternalSarif = (
  sarifJson: string | Record<string, unknown>,
  options: SarifIngestOptions = {},
): readonly RfcScoreFinding[] => {
  const diagnostics = parseSarifToNormalizedDiagnostics(sarifJson, options.rootDir);
  return diagnosticsToRfcScoreFindings(diagnostics, options);
};

/** Reads and parses one or more external SARIF 2.1.0 files relative to `rootDir`. */
export const loadExternalSarifFiles = (
  rootDir: string,
  sarifPaths: readonly string[],
  options: Omit<SarifIngestOptions, 'rootDir'> = {},
): readonly RfcScoreFinding[] => {
  const findings: RfcScoreFinding[] = [];

  for (const rawPath of sarifPaths) {
    const resolved = path.resolve(rootDir, rawPath);
    if (!fs.existsSync(resolved)) {
      throw new Error(`External SARIF file not found: ${resolved}`);
    }

    const content = fs.readFileSync(resolved, 'utf8');
    findings.push(...parseExternalSarif(content, { ...options, rootDir }));
  }

  return findings;
};
