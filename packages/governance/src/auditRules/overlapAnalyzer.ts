import fs from 'node:fs';
import type { RfcRuleSpec } from '#rfc/types/score.ts';
import type { OverlapCluster, WaiverHotspot } from './types.ts';

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'when', 'must', 'should',
  'may', 'not', 'are', 'was', 'were', 'have', 'has', 'had', 'use', 'using', 'all', 'any',
  'only', 'each', 'every', 'without', 'within', 'across', 'under', 'over', 'before', 'after',
  'rule', 'rules', 'code', 'file', 'files', 'check', 'ensure', 'avoid', 'forbid', 'require',
]);

/** Extracts sorted unique normalized keywords from a rule's text fields. */
export const extractRuleKeywords = (rule: RfcRuleSpec): readonly string[] => {
  const combined = `${rule.title} ${rule.why} ${rule.rubric ?? ''}`.toLowerCase();
  const tokens = combined.match(/[a-z0-9]{3,}/g) ?? [];
  const unique = new Set<string>();
  for (const token of tokens) {
    if (!STOPWORDS.has(token)) unique.add(token);
  }
  return [...unique].sort();
};

const intersectKeywords = (a: readonly string[], b: readonly string[]): readonly string[] => {
  const setB = new Set(b);
  return a.filter((word) => setB.has(word));
};

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

/** Reads `.build-once/waivers.json` if present and aggregates waiver hotspots by `ruleId`. */
export const loadWaiverHotspots = (waiversFilePath: string): readonly WaiverHotspot[] => {
  if (!fs.existsSync(waiversFilePath)) return [];
  try {
    const raw = fs.readFileSync(waiversFilePath, 'utf8');
    const parsed: unknown = JSON.parse(raw);
    const entries: unknown[] = Array.isArray(parsed)
      ? parsed
      : isRecord(parsed) && Array.isArray(parsed['waivers'])
        ? parsed['waivers']
        : [];

    const byRule = new Map<string, { count: number; reasons: Set<string> }>();
    for (const entry of entries) {
      if (!isRecord(entry)) continue;

      const ruleId = typeof entry['ruleId'] === 'string' ? entry['ruleId'].trim() : '';
      if (!ruleId) continue;

      const count = typeof entry['count'] === 'number' && entry['count'] > 0 ? entry['count'] : 1;
      const reason = typeof entry['reason'] === 'string' ? entry['reason'].trim() : '';

      const bucket = byRule.get(ruleId) ?? { count: 0, reasons: new Set<string>() };
      bucket.count += count;
      if (reason) bucket.reasons.add(reason);
      byRule.set(ruleId, bucket);
    }

    return [...byRule.entries()]
      .filter(([, data]) => data.count >= 2)
      .map(([ruleId, data]) => ({
        ruleId,
        waiverCount: data.count,
        sampleReasons: [...data.reasons].sort().slice(0, 3),
      }))
      .sort((a, b) => b.waiverCount - a.waiverCount || a.ruleId.localeCompare(b.ruleId));
  } catch {
    return [];
  }
};

/** Detects subsumed `SHOULD`+`MUST` pairs, shared-keyword clusters, and waiver hotspots. */
export const detectOverlapClusters = (
  activeRules: readonly RfcRuleSpec[],
  waiverHotspots: readonly WaiverHotspot[],
): readonly OverlapCluster[] => {
  const clusters: OverlapCluster[] = [];
  const keywordsById = new Map<string, readonly string[]>();
  const byRfc = new Map<string, RfcRuleSpec[]>();

  for (const rule of activeRules) {
    keywordsById.set(rule.id, extractRuleKeywords(rule));
    const list = byRfc.get(rule.rfc) ?? [];
    list.push(rule);
    byRfc.set(rule.rfc, list);
  }

  for (const [rfc, rfcRules] of [...byRfc.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    const sorted = [...rfcRules].sort((a, b) => a.id.localeCompare(b.id));
    for (let i = 0; i < sorted.length; i += 1) {
      const left = sorted[i];
      if (!left) continue;
      for (let j = i + 1; j < sorted.length; j += 1) {
        const right = sorted[j];
        if (!right) continue;
        const shared = intersectKeywords(keywordsById.get(left.id) ?? [], keywordsById.get(right.id) ?? []);
        const isMustShouldPair =
          (left.tier === 'MUST' && right.tier === 'SHOULD') ||
          (left.tier === 'SHOULD' && right.tier === 'MUST');

        if (isMustShouldPair && shared.length >= 2) {
          const mustRule = left.tier === 'MUST' ? left : right;
          const shouldRule = left.tier === 'SHOULD' ? left : right;
          clusters.push({
            id: `subsumed:${mustRule.id}:${shouldRule.id}`,
            rfc,
            kind: 'subsumed-should-must',
            ruleIds: [mustRule.id, shouldRule.id],
            sharedKeywords: shared,
            suggestedAction: 'promote-or-retire-should',
            rationale: `SHOULD rule ${shouldRule.id} overlaps MUST rule ${mustRule.id} on [${shared.slice(0, 5).join(', ')}].`,
          });
        } else if (!isMustShouldPair && shared.length >= 4) {
          clusters.push({
            id: `keywords:${left.id}:${right.id}`,
            rfc,
            kind: 'shared-keywords',
            ruleIds: [left.id, right.id],
            sharedKeywords: shared,
            suggestedAction: 'consolidate',
            rationale: `Same-RFC rules share ${shared.length} keywords [${shared.slice(0, 5).join(', ')}].`,
          });
        }
      }
    }
  }

  for (const hotspot of waiverHotspots) {
    const rule = activeRules.find((r) => r.id === hotspot.ruleId);
    if (!rule) continue;
    clusters.push({
      id: `waiver:${hotspot.ruleId}`,
      rfc: rule.rfc,
      kind: 'waiver-hotspot',
      ruleIds: [hotspot.ruleId],
      sharedKeywords: [],
      suggestedAction: 'review-waiver-hotspot',
      rationale: `Rule ${hotspot.ruleId} accumulated ${hotspot.waiverCount} waiver(s) in .build-once/waivers.json.`,
    });
  }

  return clusters.sort((a, b) => a.id.localeCompare(b.id));
};
