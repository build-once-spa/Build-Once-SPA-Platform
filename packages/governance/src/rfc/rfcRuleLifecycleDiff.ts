import type { RfcManifestDiff, RfcRuleFieldChange, RfcRuleMigrationEntry } from './types/lifecycle.ts';
import type { RfcManifest, RfcRuleSpec } from './types/score.ts';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}(?:T.*)?$/;

/** Checks whether an unknown value is a non-empty trimmed string. */
export const isNonEmptyString = (value: unknown): value is string => {
  return typeof value === 'string' && value.trim().length > 0;
};

const validDate = (value: string): boolean => {
  return ISO_DATE.test(value) && !Number.isNaN(Date.parse(value));
};

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

/** Validates required and optional date fields on deprecation/alias lifecycle metadata. */
export const collectLifecycleMetadataErrors = (kind: string, id: string, meta: unknown, now: Date): string[] => {
  const errors: string[] = [];
  if (!isRecord(meta)) return [`${kind} "${id}" is missing lifecycle metadata.`];

  for (const field of ['since', 'reason', 'owner']) {
    if (!isNonEmptyString(meta[field])) errors.push(`${kind} "${id}" requires non-empty ${field}.`);
  }

  const today = now.toISOString().slice(0, 10);
  for (const field of ['reviewBy', 'expiresAt']) {
    const value = meta[field];
    if (value === undefined) continue;

    if (!isNonEmptyString(value) || !validDate(value)) {
      errors.push(`${kind} "${id}" has invalid ${field} date.`);
    } else if (field === 'expiresAt' && value.slice(0, 10) < today) {
      errors.push(`${kind} "${id}" expired on ${value}; retire, refresh, or remove it.`);
    }
  }

  return errors;
};

/** Builds a stable compatibility table for every retired alias ID. */
export const buildRfcRuleMigrationMap = (manifest: RfcManifest): readonly RfcRuleMigrationEntry[] => {
  return [...(manifest.ruleAliases ?? [])]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((alias) => ({
      id: alias.id,
      canonicalId: alias.canonicalId,
      since: alias.since,
      retiredIn: alias.retiredIn,
      reason: alias.reason,
      owner: alias.owner,
      ...(alias.reviewBy === undefined ? {} : { reviewBy: alias.reviewBy }),
      ...(alias.expiresAt === undefined ? {} : { expiresAt: alias.expiresAt }),
    }));
};

const changedFields = (from: RfcRuleSpec, to: RfcRuleSpec): readonly RfcRuleFieldChange[] => {
  const fields: (keyof RfcRuleSpec)[] = [
    'rfc',
    'section',
    'title',
    'tier',
    'weight',
    'engine',
    'lifecycle',
  ];
  return fields
    .filter((field) => JSON.stringify(from[field]) !== JSON.stringify(to[field]))
    .map((field) => ({ field, from: from[field], to: to[field] }));
};

/** Computes a deterministic diff of active rule IDs, changed fields, and alias mappings. */
export const diffRfcManifests = (from: RfcManifest, to: RfcManifest): RfcManifestDiff => {
  const fromRules = new Map(from.rules.map((rule) => [rule.id, rule]));
  const toRules = new Map(to.rules.map((rule) => [rule.id, rule]));
  const fromAliases = new Map((from.ruleAliases ?? []).map((alias) => [alias.id, alias]));
  const toAliases = new Map((to.ruleAliases ?? []).map((alias) => [alias.id, alias]));

  const changedRules: { readonly id: string; readonly changes: readonly RfcRuleFieldChange[] }[] = [];
  for (const id of [...toRules.keys()].sort()) {
    const prevRule = fromRules.get(id);
    const nextRule = toRules.get(id);
    if (!prevRule || !nextRule) continue;

    const changes = changedFields(prevRule, nextRule);
    if (changes.length > 0) changedRules.push({ id, changes });
  }

  return {
    fromVersion: from.version,
    toVersion: to.version,
    addedRuleIds: [...toRules.keys()].filter((id) => !fromRules.has(id)).sort(),
    removedRuleIds: [...fromRules.keys()].filter((id) => !toRules.has(id)).sort(),
    changedRules,
    addedAliases: [...toAliases.values()].filter((alias) => !fromAliases.has(alias.id)).sort((a, b) => a.id.localeCompare(b.id)),
    removedAliases: [...fromAliases.values()].filter((alias) => !toAliases.has(alias.id)).sort((a, b) => a.id.localeCompare(b.id)),
  };
};
