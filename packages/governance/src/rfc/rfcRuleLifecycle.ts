import type { RfcManifest, RfcRuleSpec } from './rfcScoreTypes.ts';
import type {
  RfcManifestDiff,
  RfcRuleFieldChange,
  RfcRuleLifecycleValidation,
  RfcRuleMigrationEntry,
  RfcRuleResolution,
} from './rfcRuleLifecycleTypes.ts';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}(?:T.*)?$/;

function nonEmpty(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function validDate(value: string): boolean {
  return ISO_DATE.test(value) && !Number.isNaN(Date.parse(value));
}

function isoDay(value: string): string {
  return value.slice(0, 10);
}

function metadataErrors(kind: string, id: string, meta: unknown, now: Date): string[] {
  const errors: string[] = [];
  if (!meta || typeof meta !== 'object') return [`${kind} "${id}" is missing lifecycle metadata.`];

  const record = meta as Record<string, unknown>;
  for (const field of ['since', 'reason', 'owner']) {
    if (!nonEmpty(record[field])) errors.push(`${kind} "${id}" requires non-empty ${field}.`);
  }

  const today = isoDay(now.toISOString());
  for (const field of ['reviewBy', 'expiresAt']) {
    const value = record[field];
    if (value === undefined) continue;

    if (!nonEmpty(value) || !validDate(value)) {
      errors.push(`${kind} "${id}" has invalid ${field} date.`);
    } else if (field === 'expiresAt' && isoDay(value) < today) {
      errors.push(`${kind} "${id}" expired on ${value}; retire, refresh, or remove it.`);
    }
  }

  return errors;
}

function validateAliases(manifest: RfcManifest, rulesById: ReadonlyMap<string, RfcRuleSpec>, now: Date): string[] {
  const errors: string[] = [];
  const aliases = manifest.ruleAliases ?? [];
  if (!Array.isArray(aliases)) return ['Manifest ruleAliases must be an array when present.'];

  const seen = new Set<string>();
  for (const alias of aliases) {
    if (!nonEmpty(alias.id) || !nonEmpty(alias.canonicalId)) {
      errors.push('Every ruleAlias requires non-empty id and canonicalId.');
      continue;
    }

    if (seen.has(alias.id)) errors.push(`Duplicate rule alias id "${alias.id}".`);
    seen.add(alias.id);
    if (rulesById.has(alias.id)) errors.push(`Alias id "${alias.id}" collides with an active rule id (retired IDs cannot be reused).`);
    if (alias.id === alias.canonicalId) errors.push(`Alias "${alias.id}" cannot target itself.`);

    const targetRule = rulesById.get(alias.canonicalId);
    if (!targetRule) {
      errors.push(`Alias "${alias.id}" targets missing or non-canonical rule "${alias.canonicalId}".`);
    } else if (targetRule.lifecycle === 'deprecated') {
      errors.push(`Alias "${alias.id}" must target an active rule, not deprecated "${alias.canonicalId}".`);
    }

    errors.push(...metadataErrors('Rule alias', alias.id, alias, now));
    if (!nonEmpty(alias.retiredIn)) errors.push(`Rule alias "${alias.id}" requires non-empty retiredIn.`);
  }
  return errors;
}

/** Validates rule lifecycle metadata and the alias graph without mutating the manifest. */
export function validateRfcRuleLifecycle(
  manifest: RfcManifest,
  now: Date = new Date(),
): RfcRuleLifecycleValidation {
  const errors: string[] = [];
  const warnings: string[] = [];
  const rulesById = new Map<string, RfcRuleSpec>();
  const deprecatedRuleIds: string[] = [];

  for (const rule of manifest.rules) {
    if (!nonEmpty(rule.id)) {
      errors.push('Manifest rule is missing a non-empty id.');
      continue;
    }

    if (rulesById.has(rule.id)) errors.push(`Duplicate active rule id "${rule.id}".`);
    rulesById.set(rule.id, rule);

    const lifecycle = rule.lifecycle ?? 'active';
    if (lifecycle !== 'active' && lifecycle !== 'deprecated') {
      errors.push(`Rule "${rule.id}" has invalid lifecycle "${String(lifecycle)}".`);
    }

    if (lifecycle === 'deprecated') {
      deprecatedRuleIds.push(rule.id);
      errors.push(...metadataErrors('Deprecated rule', rule.id, rule.deprecation, now));

      if (rule.deprecation?.supersededBy) {
        if (rule.deprecation.supersededBy === rule.id) errors.push(`Deprecated rule "${rule.id}" cannot supersede itself.`);
        if (!rulesById.has(rule.deprecation.supersededBy) && !manifest.rules.some((r) => r.id === rule.deprecation?.supersededBy)) {
          errors.push(`Deprecated rule "${rule.id}" points to missing supersededBy "${rule.deprecation.supersededBy}".`);
        }

        warnings.push(`Rule "${rule.id}" is deprecated; prefer "${rule.deprecation.supersededBy}".`);
      }
    }
  }

  errors.push(...validateAliases(manifest, rulesById, now));
  const activeRuleIds = [...rulesById.keys()].filter((id) => !deprecatedRuleIds.includes(id)).sort();
  return {
    ok: errors.length === 0,
    errors,
    warnings,
    activeRuleIds,
    deprecatedRuleIds: deprecatedRuleIds.sort(),
    aliasCount: manifest.ruleAliases?.length ?? 0,
  };
}

/** Resolves an active, deprecated, or retired alias ID to its canonical active rule ID. */
export function resolveRfcRuleId(manifest: RfcManifest, requestedId: string): RfcRuleResolution | null {
  const rule = manifest.rules.find((candidate) => candidate.id === requestedId);
  if (rule) {
    const deprecated = rule.lifecycle === 'deprecated';
    const target = rule.deprecation?.supersededBy;

    return {
      requestedId,
      canonicalId: target ?? rule.id,
      deprecated,
      deprecatedMetadata: rule.deprecation,
      warning: deprecated ? `Rule "${requestedId}" is deprecated${target ? `; prefer "${target}"` : ''}.` : undefined,
    };
  }

  const alias = manifest.ruleAliases?.find((candidate) => candidate.id === requestedId);
  const aliasTarget = alias ? manifest.rules.find((candidate) => candidate.id === alias.canonicalId) : undefined;
  if (!alias || !aliasTarget || aliasTarget.lifecycle === 'deprecated') return null;

  return {
    requestedId,
    canonicalId: alias.canonicalId,
    deprecated: false,
    alias,
    warning: `Rule "${alias.id}" was retired in ${alias.retiredIn} and now resolves to "${alias.canonicalId}": ${alias.reason}`,
  };
}

/** Builds a stable compatibility table for every retired alias ID. */
export function buildRfcRuleMigrationMap(manifest: RfcManifest): readonly RfcRuleMigrationEntry[] {
  return [...(manifest.ruleAliases ?? [])]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((alias) => ({
      id: alias.id,
      canonicalId: alias.canonicalId,
      since: alias.since,
      retiredIn: alias.retiredIn,
      reason: alias.reason,
      owner: alias.owner,
      reviewBy: alias.reviewBy,
      expiresAt: alias.expiresAt,
    }));
}

function changedFields(from: RfcRuleSpec, to: RfcRuleSpec): readonly RfcRuleFieldChange[] {
  const fields: (keyof RfcRuleSpec)[] = ['rfc', 'section', 'title', 'tier', 'weight', 'engine', 'lifecycle'];
  return fields
    .filter((field) => JSON.stringify(from[field]) !== JSON.stringify(to[field]))
    .map((field) => ({ field, from: from[field], to: to[field] }));
}

/** Computes a deterministic diff of active rule IDs, changed fields, and alias mappings. */
export function diffRfcManifests(from: RfcManifest, to: RfcManifest): RfcManifestDiff {
  const fromRules = new Map(from.rules.map((rule) => [rule.id, rule]));
  const toRules = new Map(to.rules.map((rule) => [rule.id, rule]));
  const fromAliases = new Map((from.ruleAliases ?? []).map((alias) => [alias.id, alias]));
  const toAliases = new Map((to.ruleAliases ?? []).map((alias) => [alias.id, alias]));

  return {
    fromVersion: from.version,
    toVersion: to.version,
    addedRuleIds: [...toRules.keys()].filter((id) => !fromRules.has(id)).sort(),
    removedRuleIds: [...fromRules.keys()].filter((id) => !toRules.has(id)).sort(),
    changedRules: [...toRules.keys()]
      .filter((id) => fromRules.has(id))
      .sort()
      .map((id) => ({ id, changes: changedFields(fromRules.get(id)!, toRules.get(id)!) }))
      .filter((entry) => entry.changes.length > 0),
    addedAliases: [...toAliases.values()].filter((alias) => !fromAliases.has(alias.id)).sort((a, b) => a.id.localeCompare(b.id)),
    removedAliases: [...fromAliases.values()].filter((alias) => !toAliases.has(alias.id)).sort((a, b) => a.id.localeCompare(b.id)),
  };
}
