import { CHECK_STATUS } from '@build-once-spa/contracts/governance';
import { matchesGlobPatterns } from '#rfc/rfcRuleMatcher.ts';
import type { WaiverEntry, WaiverRegistryResult } from './types.ts';

/** Checks whether an active waiver matches any candidate rule ID and normalized file path. */
export const isWaiverMatchingTarget = (
  waiver: WaiverEntry,
  ruleIds: readonly string[],
  filePath: string,
): boolean => {
  if (!ruleIds.includes(waiver.ruleId)) return false;
  const normFile = filePath.replace(/\\/g, '/').replace(/^\.\//, '');
  const normScope = waiver.scope.replace(/\\/g, '/').replace(/^\.\//, '');
  return normFile === normScope || matchesGlobPatterns(normFile, [normScope]);
};

/** Filters findings suppressed by active waivers and returns kept findings plus suppression count. */
export const filterSuppressedFindings = <T extends { readonly ruleId: string; readonly file: string }>(
  findings: readonly T[],
  activeWaivers: readonly WaiverEntry[],
  resolveAltRuleIds?: (finding: T) => readonly string[],
): { readonly kept: readonly T[]; readonly suppressedCount: number } => {
  if (activeWaivers.length === 0) return { kept: findings, suppressedCount: 0 };

  const kept: T[] = [];
  let suppressedCount = 0;

  for (const finding of findings) {
    const candidateIds = resolveAltRuleIds ? [finding.ruleId, ...resolveAltRuleIds(finding)] : [finding.ruleId];
    const waived = activeWaivers.some((w) => isWaiverMatchingTarget(w, candidateIds, finding.file));
    if (waived) suppressedCount += 1;
    else kept.push(finding);
  }

  return { kept, suppressedCount };
};

/** Formats a concise human-readable audit telemetry summary for a loaded waiver registry. */
export const formatWaiverRegistrySummary = (result: WaiverRegistryResult): string => {
  const { telemetry } = result;
  if (!result.exists) return 'No waiver registry found (.build-once/waivers.json absent).';

  const status = result.ok ? CHECK_STATUS.PASS : CHECK_STATUS.FAIL;
  const nearest = telemetry.nearestExpiry ? `, nearestExpiry=${telemetry.nearestExpiry}` : '';
  const owners = telemetry.owners.length > 0 ? `, owners=[${telemetry.owners.join(', ')}]` : '';
  const header = `${status} waivers: active=${telemetry.activeCount}, expired=${telemetry.expiredCount}, errors=${telemetry.errorCount}${nearest}${owners}`;
  if (result.errors.length === 0) return header;

  const details = result.errors.map((e) => `- [${e.code}] ${e.message}`).join('\n');
  return `${header}\n${details}`;
};
