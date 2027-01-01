import { DEFAULT_RFC_DOC_URLS, DEFAULT_RFC_SOURCE_CONFIG } from '#config/defaults/governanceDefaults.ts';
import { RFC_RULE_TIER } from './score/rfcRuleTierEnums.ts';
import type { RfcRuleAlias } from './types/lifecycle.ts';
import type { RfcManifest, RfcRuleSpec } from './types/score.ts';

/** Bundled offline fallback manifest preserving core RFC-001/003 guardrails during remote outages (FM-4). */
export const FALLBACK_RFC_MANIFEST: RfcManifest = {
  schemaVersion: '1.0',
  version: DEFAULT_RFC_SOURCE_CONFIG.ref,
  name: 'Bundled Fallback RFC Manifest',
  defaultThresholds: { failUnder: 85, warnUnder: 95, failOnMust: true },
  rules: [
    {
      id: 'RFC-001-TS-NO-ANY',
      rfc: 'RFC-001',
      section: '§10.4',
      title: 'Forbid explicit TypeScript any keyword',
      docUrl: DEFAULT_RFC_DOC_URLS.rfc001Testing,
      tier: RFC_RULE_TIER.MUST,
      weight: 15,
      appliesTo: ['**/*.ts'],
      exclude: ['**/*.d.ts', '**/__tests__/**', 'tests/**'],
      engine: 'ast',
      astRule: 'no-any',
      why: 'Explicit `any` disables TypeScript boundary checks.',
      fixSuggestion: 'Replace `any` with `unknown` plus a type guard or explicit interface.',
    },
    {
      id: 'RFC-001-NO-EMPTY-CATCH',
      rfc: 'RFC-001',
      section: '§10.4',
      title: 'Forbid silent uncommented empty catch blocks',
      docUrl: DEFAULT_RFC_DOC_URLS.rfc001Testing,
      tier: RFC_RULE_TIER.MUST,
      weight: 10,
      appliesTo: ['**/*.ts'],
      exclude: ['**/*.d.ts', '**/__tests__/**', 'tests/**'],
      engine: 'ast',
      astRule: 'no-empty-catch',
      why: 'Empty catches silently hide runtime failures.',
      fixSuggestion: 'Log at warn/error, rethrow, or add a concise comment explaining why ignoring is safe.',
    },
    {
      id: 'RFC-003-NO-WILDCARD-IAM',
      rfc: 'RFC-003',
      section: '§3.1',
      title: 'Forbid wildcard IAM actions or resources in AWS CDK stacks',
      docUrl: DEFAULT_RFC_DOC_URLS.rfc003Iam,
      tier: RFC_RULE_TIER.MUST,
      weight: 15,
      appliesTo: ['infra/**/*.ts', 'packages/cdk-*/**/*.ts'],
      exclude: ['**/*.d.ts', '**/__tests__/**', 'tests/**'],
      engine: 'pattern',
      pattern: "(?:actions|resources)\\s*:\\s*\\[\\s*['\"](?:\\*|[a-z0-9-]+:\\*)['\"]\\s*\\]",
      why: 'Wildcard IAM statements violate least privilege.',
      fixSuggestion: 'Enumerate exact IAM actions and scoped resource ARNs.',
    },
  ],
};

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

const isRuleSpecArray = (value: unknown): value is readonly RfcRuleSpec[] => {
  return Array.isArray(value) && value.every(isRecord);
};

const isRuleAliasArray = (value: unknown): value is readonly RfcRuleAlias[] => {
  return Array.isArray(value) && value.every(isRecord);
};

/** Validates and normalizes raw `rfc-manifest.json` content into a typed `RfcManifest`. */
export const parseManifestJson = (raw: string, sourceLabel: string): RfcManifest => {
  const parsed: unknown = JSON.parse(raw);
  if (!isRecord(parsed) || !isRuleSpecArray(parsed['rules'])) {
    throw new Error(`Invalid RFC manifest at ${sourceLabel}: missing rules[] array.`);
  }
  if (parsed['ruleAliases'] !== undefined && !isRuleAliasArray(parsed['ruleAliases'])) {
    throw new Error(`Invalid RFC manifest at ${sourceLabel}: ruleAliases must be an array when present.`);
  }

  const thresholds = isRecord(parsed['defaultThresholds']) ? parsed['defaultThresholds'] : {};
  const description = typeof parsed['description'] === 'string' ? parsed['description'] : undefined;
  const homepage = typeof parsed['homepage'] === 'string' ? parsed['homepage'] : undefined;
  const ruleAliases = parsed['ruleAliases'];

  return {
    schemaVersion: String(parsed['schemaVersion'] ?? '1.0'),
    version: String(parsed['version'] ?? 'unknown'),
    name: String(parsed['name'] ?? 'Custom RFC Manifest'),
    ...(description === undefined ? {} : { description }),
    ...(homepage === undefined ? {} : { homepage }),
    defaultThresholds: {
      failUnder: Number(thresholds['failUnder'] ?? 85),
      warnUnder: Number(thresholds['warnUnder'] ?? 95),
      failOnMust: Boolean(thresholds['failOnMust'] ?? true),
    },
    rules: parsed['rules'],
    ...(ruleAliases === undefined ? {} : { ruleAliases }),
  };
};
