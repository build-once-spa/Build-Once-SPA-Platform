import type {
  ContextFinding,
  ContextRulePatch,
  ContextRuleRecord,
  ContextRuleScope,
  ContextRuleTier,
} from '../types.ts';

const errorFinding = (code: ContextFinding['code'], path: string, message: string): ContextFinding => {
  return {
    code,
    severity: 'error',
    path,
    message,
  };
};

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

const isNonEmptyString = (value: unknown): value is string => {
  return typeof value === 'string' && value.trim().length > 0;
};

const isRuleScope = (value: unknown): value is ContextRuleScope => {
  return value === 'global' || value === 'workspace' || value === 'org';
};

const isRuleTier = (value: unknown): value is ContextRuleTier => {
  return value === 'MUST' || value === 'SHOULD';
};

const readStringArray = (value: unknown): readonly string[] | null => {
  if (!Array.isArray(value)) return null;
  const out: string[] = [];
  for (const item of value) {
    if (!isNonEmptyString(item)) return null;
    out.push(item);
  }
  return out;
};

/** Validates and normalizes a single raw rule object into a `ContextRuleRecord`. */
export const parseRuleRecord = (value: unknown, path: string, findings: ContextFinding[]): ContextRuleRecord | null => {
  if (!isRecord(value)) {
    findings.push(errorFinding('rule-invalid-field', path, 'Registry rule entry must be an object.'));
    return null;
  }

  const { id, scope, tier, title, cues, module: moduleName, anchor, aliases, examplesRef } = value;
  if (!isNonEmptyString(id) || !isRuleScope(scope) || !isRuleTier(tier) || !isNonEmptyString(title)) {
    findings.push(errorFinding('rule-invalid-field', path, `Registry rule "${String(id ?? '?')}" requires id, valid scope, tier, and title.`));
    return null;
  }

  const cueList = readStringArray(cues);
  const aliasList = aliases === undefined ? [] : readStringArray(aliases);
  if (cueList === null || cueList.length === 0 || aliasList === null || !isNonEmptyString(moduleName) || !isNonEmptyString(anchor)) {
    findings.push(errorFinding('rule-invalid-field', path, `Registry rule "${id}" requires non-empty cues, module, anchor, and valid aliases.`));
    return null;
  }

  const normalizedExamplesRef = isNonEmptyString(examplesRef) ? examplesRef.trim() : undefined;
  return {
    id,
    scope,
    tier,
    title,
    cues: cueList,
    module: moduleName,
    anchor,
    ...(aliasList.length === 0 ? {} : { aliases: aliasList }),
    ...(normalizedExamplesRef === undefined ? {} : { examplesRef: normalizedExamplesRef }),
  };
};

/** Applies consumer-injectable `add`, `override`, and `disable` patches over a merged rule map. */
export const applyRulePatches = (
  ruleMap: Map<string, ContextRuleRecord>,
  patches: readonly ContextRulePatch[],
  findings: ContextFinding[],
): void => {
  const patchPath = 'aiContext.rules.patches';

  for (const patch of patches) {
    if (patch.op === 'add') {
      const candidate = parseRuleRecord(patch.rule, patchPath, findings);
      if (candidate === null) continue;
      if (ruleMap.has(candidate.id)) {
        findings.push(errorFinding('rule-duplicate-id', patchPath, `Patch cannot add duplicate rule id "${candidate.id}".`));
        continue;
      }
      ruleMap.set(candidate.id, candidate);
      continue;
    }

    const existing = ruleMap.get(patch.id);
    if (existing === undefined) {
      findings.push(errorFinding('rule-patch-unknown', patchPath, `Patch targets unknown rule id "${patch.id}".`));
      continue;
    }

    if (patch.op === 'disable') {
      ruleMap.delete(patch.id);
      continue;
    }

    const updated = parseRuleRecord({
      ...existing,
      ...patch.changes,
      id: existing.id,
    }, patchPath, findings);
    if (updated !== null) ruleMap.set(existing.id, updated);
  }
};
