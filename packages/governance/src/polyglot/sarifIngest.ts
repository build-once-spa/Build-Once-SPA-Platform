import fs from 'node:fs';
import path from 'node:path';
import type { RfcRuleTier, RfcScoreFinding } from '../rfc/types/score.ts';
import { parseSarifRuns, type SarifRuleDescriptor } from './sarifParser.ts';
import type { SarifIngestOptions } from './types.ts';

const DEFAULT_SARIF_DOC_URL = 'https://docs.oasis-open.org/sarif/sarif/v2.1.0/sarif-v2.1.0.html';

const normalizeArtifactUri = (rawUri: string | undefined, rootDir?: string): string => {
  if (!rawUri) return 'unknown';

  const cleaned = rawUri.replace(/^file:\/\//i, '').replace(/\\/g, '/');
  if (!rootDir || !path.isAbsolute(cleaned)) {
    return cleaned.replace(/^\.\//, '');
  }

  return path.relative(rootDir, cleaned).replace(/\\/g, '/');
};

const classifySarifLevel = (
  level: string | undefined,
  defaultWeight: number,
  warnOnly: boolean,
): { readonly tier: RfcRuleTier; readonly blocking: boolean; readonly penalty: number } => {
  const norm = (level ?? 'warning').toLowerCase();
  if (norm === 'error') {
    return { tier: 'MUST', blocking: !warnOnly, penalty: defaultWeight };
  }

  if (norm === 'note' || norm === 'none') {
    return { tier: 'MAY', blocking: false, penalty: 0 };
  }

  return { tier: 'SHOULD', blocking: false, penalty: Math.min(defaultWeight, 4) };
};

/** Parses standard SARIF 2.1.0 JSON output from mypy, pyright, ruff, roslyn, clang-tidy, cppcheck, or eslint. */
export const parseExternalSarif = (
  sarifJson: string | Record<string, unknown>,
  options: SarifIngestOptions = {},
): readonly RfcScoreFinding[] => {
  const parsed: unknown = typeof sarifJson === 'string' ? JSON.parse(sarifJson) : sarifJson;
  const runs = parseSarifRuns(parsed);

  const rfc = options.rfc ?? 'RFC-001';
  const section = options.section ?? '§10.5';
  const defaultWeight = options.defaultWeight ?? 10;
  const warnOnly = Boolean(options.warnOnly);
  const findings: RfcScoreFinding[] = [];

  for (const run of runs) {
    const toolName = run.tool?.driver?.name?.trim() || 'external-sarif';
    const rulesById = new Map<string, SarifRuleDescriptor>();

    for (const rule of run.tool?.driver?.rules ?? []) {
      if (rule.id) rulesById.set(rule.id, rule);
    }

    for (const result of run.results ?? []) {
      const rawRuleId = result.ruleId?.trim() || 'SARIF-FINDING';
      const ruleMeta = rulesById.get(rawRuleId);
      const severity = classifySarifLevel(result.level, defaultWeight, warnOnly);

      const phys = result.locations?.[0]?.physicalLocation;
      const file = normalizeArtifactUri(phys?.artifactLocation?.uri, options.rootDir);
      const line = Math.max(1, phys?.region?.startLine ?? 1);
      const messageText = result.message?.text?.trim() || `${toolName} reported ${rawRuleId}.`;

      findings.push({
        ruleId: `${toolName}:${rawRuleId}`,
        rfc,
        section,
        tier: severity.tier,
        engine: 'pattern',
        blocking: severity.blocking,
        file,
        line,
        message: `[${toolName}] ${messageText}`,
        why: ruleMeta?.shortDescription?.text ?? `External static analyzer (${toolName}) finding ingested via SARIF 2.1.0.`,
        fixSuggestion: `Resolve ${rawRuleId} reported by ${toolName} at ${file}:${line}.`,
        docUrl: ruleMeta?.helpUri ?? DEFAULT_SARIF_DOC_URL,
        penalty: severity.penalty,
      });
    }
  }

  return findings;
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
