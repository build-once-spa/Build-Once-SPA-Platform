import {
  buildRfcRuleMigrationMap,
  collectLifecycleMetadataErrors,
  diffRfcManifests,
  isNonEmptyString,
} from './rfcRuleLifecycleDiff.ts';
import type { RfcRuleLifecycleValidation, RfcRuleResolution } from './types/lifecycle.ts';
import type { RfcManifest, RfcRuleSpec } from './types/score.ts';

export { buildRfcRuleMigrationMap, diffRfcManifests };

const validateAliases = (manifest: RfcManifest, rulesById: ReadonlyMap<string, RfcRuleSpec>, now: Date): string[] => {
  const errors: string[] = [];
  const aliases = manifest.ruleAliases ?? [];
  if (!Array.isArray(aliases)) return ['Manifest ruleAliases must be an array when present.'];

  const seen = new Set<string>();
  for (const alias of aliases) {
    if (!isNonEmptyString(alias.id) || !isNonEmptyString(alias.canonicalId)) {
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

    errors.push(...collectLifecycleMetadataErrors('Rule alias', alias.id, alias, now));
    if (!isNonEmptyString(alias.retiredIn)) errors.push(`Rule alias "${alias.id}" requires non-empty retiredIn.`);
  }
  return errors;
};

/** Validates rule lifecycle metadata and the alias graph without mutating the manifest. */
export const validateRfcRuleLifecycle = (
  manifest: RfcManifest,
  now: Date = new Date(),
): RfcRuleLifecycleValidation => {
  const errors: string[] = [];
  const warnings: string[] = [];
  const rulesById = new Map<string, RfcRuleSpec>();
  const deprecatedRuleIds: string[] = [];

  for (const rule of manifest.rules) {
    if (!isNonEmptyString(rule.id)) {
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
      errors.push(...collectLifecycleMetadataErrors('Deprecated rule', rule.id, rule.deprecation, now));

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
};

/** Resolves an active, deprecated, or retired alias ID to its canonical active rule ID. */
export const resolveRfcRuleId = (manifest: RfcManifest, requestedId: string): RfcRuleResolution | null => {
  const rule = manifest.rules.find((candidate) => candidate.id === requestedId);
  if (rule) {
    const deprecated = rule.lifecycle === 'deprecated';
    const target = rule.deprecation?.supersededBy;
    const warning = deprecated ? `Rule "${requestedId}" is deprecated${target ? `; prefer "${target}"` : ''}.` : undefined;

    return {
      requestedId,
      canonicalId: target ?? rule.id,
      deprecated,
      deprecatedMetadata: rule.deprecation,
      warning,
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
};
