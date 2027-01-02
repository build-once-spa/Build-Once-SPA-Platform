import fs from 'node:fs';
import path from 'node:path';
import { parseManifestJson } from '#rfc/rfcFallbackManifest.ts';
import type { RfcRuleSpec, RfcRuleTier } from '#rfc/types/score.ts';
import { DEFAULT_AUDIT_MANIFEST_PATH, DEFAULT_AUDIT_RULES_THRESHOLDS, DEFAULT_AUDIT_WAIVERS_PATH } from './defaults.ts';
import { detectOverlapClusters, loadWaiverHotspots } from './overlapAnalyzer.ts';
import { buildHumanGuardedProposal, countWords, formatAuditRulesMarkdown } from './proposalGenerator.ts';
import { evaluateAuditTriggers } from './triggerEvaluator.ts';
import type { AuditRulesOptions, AuditRulesReport, AuditRulesThresholds } from './types.ts';

const parseMajorMinor = (value: unknown): readonly [number, number] | undefined => {
  const match = typeof value === 'string' ? /^v?(\d+)\.(\d+)/i.exec(value.trim()) : null;
  return match ? [Number(match[1]), Number(match[2])] : undefined;
};

const toFieldMap = (value: unknown): ReadonlyMap<string, unknown> | undefined =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? new Map(Object.entries(value)) : undefined;

const computeVersionDelta = (fields: ReadonlyMap<string, unknown>, meta?: ReadonlyMap<string, unknown>): number => {
  const current = parseMajorMinor(fields.get('version'));
  const lastAudited = parseMajorMinor(fields.get('lastAuditedVersion') ?? meta?.get('lastAuditedVersion'));
  return current && lastAudited ? Math.max(0, (current[0] - lastAudited[0]) * 100 + (current[1] - lastAudited[1])) : 0;
};

const readUpdatesSinceLastAudit = (rawJson: string, override?: number): number => {
  if (typeof override === 'number' && Number.isFinite(override)) return Math.max(0, override);

  try {
    const fields = toFieldMap(JSON.parse(rawJson));
    if (!fields) return 0;

    const meta = toFieldMap(fields.get('auditMetadata'));
    const direct = fields.get('updatesSinceLastAudit');
    const nested = meta?.get('updatesSinceLastAudit');
    const explicit = Math.max(0, typeof direct === 'number' ? direct : typeof nested === 'number' ? nested : 0);

    return Math.max(explicit, computeVersionDelta(fields, meta));
  } catch {
    return 0;
  }
};

const hasLastAudited = (rule: RfcRuleSpec): boolean => typeof rule.lastAudited === 'string' && rule.lastAudited.trim().length > 0;

const writeOutputFile = (rootDir: string, outPath: string | undefined, content: string): void => {
  if (!outPath) return;

  const resolved = path.resolve(rootDir, outPath);
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  fs.writeFileSync(resolved, content, 'utf8');
};

/** Runs Goodhart + anti-ceremony analysis against an executable `rfc-manifest.json`. */
export const runAuditRules = async (options: AuditRulesOptions): Promise<AuditRulesReport> => {
  const thresholds: AuditRulesThresholds = { ...DEFAULT_AUDIT_RULES_THRESHOLDS, ...options.thresholds };
  const manifestPath = path.resolve(options.rootDir, options.manifestPath ?? DEFAULT_AUDIT_MANIFEST_PATH);
  const waiversPath = path.resolve(options.rootDir, options.waiversPath ?? DEFAULT_AUDIT_WAIVERS_PATH);

  const rawManifest = fs.readFileSync(manifestPath, 'utf8');
  const manifestBytes = Buffer.byteLength(rawManifest, 'utf8');
  const manifest = parseManifestJson(rawManifest, manifestPath);
  const updatesSinceLastAudit = readUpdatesSinceLastAudit(rawManifest, options.updatesSinceLastAudit);

  const activeRules = manifest.rules.filter((r) => r.lifecycle !== 'deprecated');
  const deprecatedRules = manifest.rules.filter((r) => r.lifecycle === 'deprecated');
  const byTier: Record<RfcRuleTier, number> = { MUST: 0, SHOULD: 0, MAY: 0 };

  let staticCount = 0;
  let semanticCount = 0;
  let totalRubricWords = 0;

  let maxSingleRubricWords = 0;
  let staleOrUnauditedCount = 0;
  const oversizedRubricRules: { id: string; rubricWords: number; examplesRef?: string }[] = [];
  const missingExamplesRefRuleIds: string[] = [];

  for (const rule of activeRules) {
    byTier[rule.tier] += 1;
    if (rule.engine === 'semantic') semanticCount += 1;
    else staticCount += 1;

    const words = countWords(rule.rubric);
    totalRubricWords += words;
    if (words > maxSingleRubricWords) maxSingleRubricWords = words;

    if (words > thresholds.maxSingleRubricWords) {
      oversizedRubricRules.push({
        id: rule.id,
        rubricWords: words,
        ...(rule.examplesRef ? { examplesRef: rule.examplesRef } : {}),
      });
    }

    if (!rule.examplesRef || rule.examplesRef.trim().length === 0) missingExamplesRefRuleIds.push(rule.id);
    if (!hasLastAudited(rule)) staleOrUnauditedCount += 1;
  }

  oversizedRubricRules.sort((a, b) => b.rubricWords - a.rubricWords || a.id.localeCompare(b.id));
  missingExamplesRefRuleIds.sort();

  const waiverHotspots = loadWaiverHotspots(waiversPath);
  const overlapClusters = detectOverlapClusters(activeRules, waiverHotspots);
  const overlapRuleIds = [...new Set(overlapClusters.flatMap((c) => c.ruleIds))].sort();

  const triggers = evaluateAuditTriggers({
    thresholds, activeCount: activeRules.length, totalRubricWords, maxSingleRubricWords,
    oversizedRuleIds: oversizedRubricRules.map((r) => r.id), manifestBytes, updatesSinceLastAudit,
    missingExamplesRefRuleIds, overlapRuleIds, overlapCount: overlapClusters.length,
  });

  const triggered = triggers.some((t) => t.triggered);
  const proposal = buildHumanGuardedProposal({
    manifestVersion: manifest.version, manifestPath, activeRules, triggers, overlapClusters, thresholds,
  });

  const report: AuditRulesReport = {
    ok: !triggered,
    triggered,
    manifestVersion: manifest.version,
    manifestPath,
    manifestBytes,
    counts: {
      totalRules: manifest.rules.length,
      activeRules: activeRules.length,
      deprecatedRules: deprecatedRules.length,
      byTier,
      byEnforcement: { static: staticCount, semantic: semanticCount },
      totalRubricWords,
      maxSingleRubricWords,
      missingExamplesRefCount: missingExamplesRefRuleIds.length,
      staleOrUnauditedCount,
      updatesSinceLastAudit,
    },
    thresholds,
    triggers,
    oversizedRubricRules,
    missingExamplesRefRuleIds,
    overlapClusters,
    waiverHotspots,
    proposal,
  };

  writeOutputFile(options.rootDir, options.proposalOut, `${JSON.stringify(proposal, null, 2)}\n`);
  writeOutputFile(options.rootDir, options.markdownOut, formatAuditRulesMarkdown(report));
  return report;
};
