import path from 'node:path';
import { DEFAULT_RFC_DOC_URLS } from '#config/defaults/governanceDefaults.ts';
import type { RfcRuleSpec, RfcScoreFinding } from '#rfc/types/score.ts';
import type { WaiverRegistryResult, WaiverTelemetry } from './types.ts';
import { filterSuppressedFindings } from './waiverMatcher.ts';
import { loadWaiverRegistry } from './waiverRegistry.ts';

const WAIVER_RULE_ID = 'RFC-004-WAIVER-AND-DISPUTE-GOVERNANCE';
const WAIVER_DOC_URL = DEFAULT_RFC_DOC_URLS.polyglotTyping.replace(/rfc-001\/README\.md$/, 'rfc-004.md');

const toWaiverErrorFindings = (
  rootDir: string,
  result: WaiverRegistryResult,
): readonly RfcScoreFinding[] => {
  const relPath = path.relative(rootDir, result.waiversPath).replace(/\\/g, '/') || '.build-once/waivers.json';
  return result.errors.map((err) => ({
    ruleId: WAIVER_RULE_ID,
    rfc: 'RFC-004',
    section: '§4',
    tier: 'MUST',
    engine: 'pattern',
    blocking: true,
    file: relPath,
    line: 1,
    message: `[${err.code}] ${err.message}`,
    why: 'Time-boxed waivers must be schema-valid, owned, linked to a tracking issue, and unexpired.',
    fixSuggestion: 'Renew or remove expired/malformed entries in .build-once/waivers.json.',
    docUrl: WAIVER_DOC_URL,
    penalty: 100,
  }));
};

/** Applies `.build-once/waivers.json` suppression and fail-closed expiry/schema findings to `rfc-score`. */
export const applyWaiversToScoreFindings = (params: {
  readonly rootDir: string;
  readonly waiversPath?: string;
  readonly now?: Date;
  readonly findings: readonly RfcScoreFinding[];
  readonly rulesById: ReadonlyMap<string, RfcRuleSpec>;
}): {
  readonly ok: boolean;
  readonly findings: readonly RfcScoreFinding[];
  readonly waiverTelemetry?: WaiverTelemetry;
} => {
  const registry = loadWaiverRegistry({
    rootDir: params.rootDir,
    ...(params.waiversPath === undefined ? {} : { waiversPath: params.waiversPath }),
    ...(params.now === undefined ? {} : { now: params.now }),
  });

  if (!registry.exists) {
    return { ok: true, findings: params.findings };
  }

  const filtered = filterSuppressedFindings(params.findings, registry.activeWaivers, (f) => {
    const astRule = params.rulesById.get(f.ruleId)?.astRule;
    return astRule ? [astRule] : [];
  });

  const errorFindings = registry.ok ? [] : toWaiverErrorFindings(params.rootDir, registry);
  const telemetry: WaiverTelemetry = {
    ...registry.telemetry,
    suppressedCount: filtered.suppressedCount,
  };

  return {
    ok: registry.ok,
    findings: [...filtered.kept, ...errorFindings],
    waiverTelemetry: telemetry,
  };
};
