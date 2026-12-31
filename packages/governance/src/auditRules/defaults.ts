import type { AuditRulesThresholds } from './types.ts';

/** Default multi-signal thresholds for `build-once-gov audit-rules`. */
export const DEFAULT_AUDIT_RULES_THRESHOLDS: AuditRulesThresholds = {
  maxActiveRules: 125,
  maxTotalRubricWords: 5500,
  maxSingleRubricWords: 120,
  maxManifestBytes: 160_000,
  maxUpdatesSinceLastAudit: 5,
  requireAllExamplesRef: true,
};

/** Default relative path to the executable RFC manifest. */
export const DEFAULT_AUDIT_MANIFEST_PATH = 'rules/rfc-manifest.json';

/** Default relative path to the optional waiver registry. */
export const DEFAULT_AUDIT_WAIVERS_PATH = '.build-once/waivers.json';
