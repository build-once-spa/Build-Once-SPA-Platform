import type { RfcRuleSpec } from '#rfc/types/score.ts';
import type {
  AuditRulesReport,
  AuditRulesThresholds,
  AuditTriggerResult,
  HumanGuardedChangesetProposal,
  OverlapCluster,
  ProposedRuleConsolidation,
  ProposedRuleTrim,
} from './types.ts';

/** Counts whitespace-delimited words in a string. */
export const countWords = (text: string | undefined): number => {
  if (!text) return 0;
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
};

const hasExamplesRef = (rule: RfcRuleSpec): boolean => {
  return typeof rule.examplesRef === 'string' && rule.examplesRef.trim().length > 0;
};

const trimRubricText = (rubric: string, maxWords: number): string => {
  const words = rubric.trim().split(/\s+/);
  if (words.length <= maxWords) return rubric.trim();
  return `${words.slice(0, Math.max(1, maxWords - 1)).join(' ')}…`;
};

/** Builds a deterministic, human-guarded proposed changeset from audit findings. */
export const buildHumanGuardedProposal = (params: {
  readonly manifestVersion: string;
  readonly manifestPath: string;
  readonly activeRules: readonly RfcRuleSpec[];
  readonly triggers: readonly AuditTriggerResult[];
  readonly overlapClusters: readonly OverlapCluster[];
  readonly thresholds: AuditRulesThresholds;
}): HumanGuardedChangesetProposal => {
  const activeById = new Map(params.activeRules.map((rule) => [rule.id, rule]));
  const rubricTrims: ProposedRuleTrim[] = params.activeRules
    .filter((rule) => countWords(rule.rubric) > params.thresholds.maxSingleRubricWords)
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((rule) => ({
      ruleId: rule.id,
      originalWords: countWords(rule.rubric),
      targetMaxWords: params.thresholds.maxSingleRubricWords,
      trimmedRubric: trimRubricText(rule.rubric ?? '', params.thresholds.maxSingleRubricWords),
      examplesRefPreserved: hasExamplesRef(rule),
    }));

  const consolidations: ProposedRuleConsolidation[] = [];
  const retiredByProposal = new Set<string>();

  for (const cluster of params.overlapClusters) {
    if (cluster.kind === 'waiver-hotspot') continue;
    const [primaryId, ...restIds] = cluster.ruleIds;
    if (!primaryId || restIds.length === 0) continue;
    const primaryRule = activeById.get(primaryId);
    for (const id of restIds) retiredByProposal.add(id);

    consolidations.push({
      clusterId: cluster.id,
      rfc: cluster.rfc,
      targetRuleId: primaryId,
      retireOrMergeRuleIds: restIds,
      action: cluster.suggestedAction,
      rationale: cluster.rationale,
      examplesRefPreserved: primaryRule ? hasExamplesRef(primaryRule) : false,
    });
  }

  const missingExamplesRefRuleIds = params.activeRules
    .filter((rule) => !retiredByProposal.has(rule.id) && !hasExamplesRef(rule))
    .map((rule) => rule.id)
    .sort();

  return {
    schemaVersion: '1.0',
    humanGuarded: true,
    autoMergeAllowed: false,
    manifestVersion: params.manifestVersion,
    generatedFrom: params.manifestPath,
    triggersFired: params.triggers.filter((t) => t.triggered).map((t) => t.id),
    rubricTrims,
    consolidations,
    missingExamplesRefRuleIds,
    examplesRefIntegrityOk: missingExamplesRefRuleIds.length === 0,
  };
};

/** Formats an `AuditRulesReport` as PR-ready Markdown with a human-guarded checklist. */
export const formatAuditRulesMarkdown = (report: AuditRulesReport): string => {
  const lines: string[] = [
    `# Goodhart & Anti-Ceremony Rule Audit (\`${report.manifestVersion}\`)`,
    '',
    '> **Human-Guarded Changeset:** This report and its proposed consolidation/trim plan require explicit human review. Auto-merge is **disabled**.',
    '',
    '## Summary Metrics',
    '',
    '| Metric | Actual | Threshold | Status |',
    '|---|---:|---:|---|',
    `| Active Rules | ${report.counts.activeRules} | ${report.thresholds.maxActiveRules} | ${report.counts.activeRules > report.thresholds.maxActiveRules ? 'TRIGGERED' : 'OK'} |`,
    `| Total Rubric Words | ${report.counts.totalRubricWords} | ${report.thresholds.maxTotalRubricWords} | ${report.counts.totalRubricWords > report.thresholds.maxTotalRubricWords ? 'TRIGGERED' : 'OK'} |`,
    `| Max Single Rubric Words | ${report.counts.maxSingleRubricWords} | ${report.thresholds.maxSingleRubricWords} | ${report.counts.maxSingleRubricWords > report.thresholds.maxSingleRubricWords ? 'TRIGGERED' : 'OK'} |`,
    `| Manifest Size (bytes) | ${report.manifestBytes} | ${report.thresholds.maxManifestBytes} | ${report.manifestBytes > report.thresholds.maxManifestBytes ? 'TRIGGERED' : 'OK'} |`,
    `| Updates Since Last Audit | ${report.counts.updatesSinceLastAudit} | ${report.thresholds.maxUpdatesSinceLastAudit} | ${report.counts.updatesSinceLastAudit > report.thresholds.maxUpdatesSinceLastAudit ? 'TRIGGERED' : 'OK'} |`,
    `| Missing \`examplesRef\` | ${report.counts.missingExamplesRefCount} | ${report.thresholds.requireAllExamplesRef ? 0 : 'optional'} | ${report.counts.missingExamplesRefCount > 0 && report.thresholds.requireAllExamplesRef ? 'TRIGGERED' : 'OK'} |`,
    '',
    `- **By Tier:** MUST=${report.counts.byTier.MUST}, SHOULD=${report.counts.byTier.SHOULD}, MAY=${report.counts.byTier.MAY}`,
    `- **By Enforcement:** static=${report.counts.byEnforcement.static}, semantic=${report.counts.byEnforcement.semantic}`,
    `- **Resulting \`examplesRef\` Integrity:** ${report.proposal.examplesRefIntegrityOk ? 'PASS (all resulting rules retain examplesRef)' : `FAIL (${report.proposal.missingExamplesRefRuleIds.join(', ')})`}`,
  ];

  if (report.proposal.consolidations.length > 0 || report.proposal.rubricTrims.length > 0) {
    lines.push('', '## Human-Guarded Consolidation & Trim Checklist', '');
    for (const c of report.proposal.consolidations) {
      lines.push(`- [ ] **Consolidate (${c.rfc})**: Keep \`${c.targetRuleId}\`, merge/retire ${c.retireOrMergeRuleIds.map((id) => `\`${id}\``).join(', ')} — ${c.rationale}`);
    }
    for (const t of report.proposal.rubricTrims) {
      lines.push(`- [ ] **Trim Rubric**: \`${t.ruleId}\` (${t.originalWords} → <=${t.targetMaxWords} words; \`examplesRef\` preserved: ${t.examplesRefPreserved})`);
    }
  }

  if (report.waiverHotspots.length > 0) {
    lines.push('', '## Waiver Hotspots (`.build-once/waivers.json`)', '');
    for (const w of report.waiverHotspots) {
      lines.push(`- \`${w.ruleId}\`: ${w.waiverCount} waiver(s)${w.sampleReasons.length > 0 ? ` (${w.sampleReasons.join('; ')})` : ''}`);
    }
  }

  return `${lines.join('\n')}\n`;
};
