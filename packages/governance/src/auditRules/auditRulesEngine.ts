import fs from 'node:fs';
import path from 'node:path';
import { parseManifestJson } from '#rfc/rfcFallbackManifest.ts';
import type { RfcRuleSpec, RfcRuleTier } from '#rfc/types/score.ts';
import { DEFAULT_AUDIT_MANIFEST_PATH, DEFAULT_AUDIT_RULES_THRESHOLDS, DEFAULT_AUDIT_WAIVERS_PATH } from './defaults.ts';
import { detectOverlapClusters, loadWaiverHotspots } from './overlapAnalyzer.ts';
import { buildHumanGuardedProposal, countWords, formatAuditRulesMarkdown } from './proposalGenerator.ts';
import { evaluateAuditTriggers } from './triggerEvaluator.ts';
import type { AuditRulesOptions, AuditRulesReport, AuditRulesThresholds } from './types.ts';

const readUpdatesSinceLastAudit = (rawJson: string, override?: number): number => {
  if (typeof override === 'number' && Number.isFinite(override)) return Math.max(0, override);

  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return 0;

    const entries = Object.entries(parsed);
    const direct = entries.find(([k]) => k === 'updatesSinceLastAudit')?.[1];
    if (typeof direct === 'number') return direct;

    const meta = entries.find(([k]) => k === 'auditMetadata')?.[1];
    if (typeof meta === 'object' && meta !== null && !Array.isArray(meta)) {
      const nested = Object.entries(meta).find(([k]) => k === 'updatesSinceLastAudit')?.[1];
      if (typeof nested === 'number') return nested;
    }
  } catch {
    return 0;
  }

  return 0;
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
