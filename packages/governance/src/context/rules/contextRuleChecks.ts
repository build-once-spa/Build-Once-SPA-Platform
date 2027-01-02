import type {
  ContextFinding,
  ContextRuleRecord,
  ContextRuleRegistrySource,
  ContextSources,
} from '../types.ts';
import { parseRuleRecord } from './contextRuleMerge.ts';

/** Creates an error-severity context finding. */
export const errorFinding = (code: ContextFinding['code'], path: string, message: string): ContextFinding => {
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

/** Checks that rule aliases do not collide with rule IDs or each other. */
export const checkRuleAliases = (
  records: readonly ContextRuleRecord[],
  path: string,
  findings: ContextFinding[],
): void => {
  const ids = new Set(records.map((record) => record.id));
  const aliasOwners = new Map<string, string>();
  for (const record of records) {
    for (const alias of record.aliases ?? []) {
      if (ids.has(alias) || aliasOwners.has(alias)) {
        findings.push(errorFinding('rule-duplicate-alias', path, `Rule alias "${alias}" collides with an active rule id or another alias.`));
        continue;
      }
      aliasOwners.set(alias, record.id);
    }
  }
};

/** Checks that every registered rule references an existing module and `<!-- rule:... -->` anchor. */
export const checkRuleAnchors = (
  records: readonly ContextRuleRecord[],
  sources: ContextSources,
  path: string,
  findings: ContextFinding[],
): void => {
  for (const record of records) {
    const mod = sources.modules.find((item) => item.name === record.module || `${item.name}.md` === record.module);
    if (!mod) {
      findings.push(errorFinding('rule-anchor-missing', path, `Rule "${record.id}" references missing module "${record.module}".`));
      continue;
    }
    if (!mod.body.includes(`<!-- rule:${record.anchor} -->`)) {
      findings.push(errorFinding('rule-anchor-missing', path, `Rule "${record.id}" anchor "${record.anchor}" is missing from module "${mod.name}".`));
    }
  }
};

/** Parses one rule registry JSON source and merges its records into `ruleMap`. */
export const mergeRegistrySource = (
  source: ContextRuleRegistrySource,
  ruleMap: Map<string, ContextRuleRecord>,
  findings: ContextFinding[],
  allowOverride: boolean,
): { readonly schemaVersion?: string; readonly version?: string } => {
  if (source.missing || source.raw === undefined) {
    findings.push(errorFinding('rules-registry-missing', source.path, `Rule registry not found at ${source.path}.`));
    return {};
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(source.raw);
  } catch {
    findings.push(errorFinding('rules-registry-invalid', source.path, 'Rule registry is not valid JSON.'));
    return {};
  }

  if (!isRecord(parsed) || !Array.isArray(parsed['rules'])) {
    findings.push(errorFinding('rules-registry-invalid', source.path, 'Rule registry must contain a rules[] array.'));
    return {};
  }

  const seenInFile = new Set<string>();
  for (const raw of parsed['rules']) {
    const record = parseRuleRecord(raw, source.path, findings);
    if (record === null) continue;
    if (seenInFile.has(record.id) || (!allowOverride && ruleMap.has(record.id))) {
      findings.push(errorFinding('rule-duplicate-id', source.path, `Duplicate rule id "${record.id}".`));
      continue;
    }
    seenInFile.add(record.id);
    ruleMap.set(record.id, record);
  }

  const version = isNonEmptyString(parsed['version']) ? parsed['version'] : undefined;
  return {
    schemaVersion: isNonEmptyString(parsed['schemaVersion']) ? parsed['schemaVersion'] : '1.0',
    ...(version === undefined ? {} : { version }),
  };
};
