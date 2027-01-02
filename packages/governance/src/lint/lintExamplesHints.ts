import fs from 'node:fs';
import path from 'node:path';
import { classifyAstViolation } from '#rfc/rfcRuleMatcher.ts';
import { DEFAULT_HINTS_BY_KEY, type LintRemediationHint } from './rfcLint/lintHintsCatalog.ts';

export type { LintRemediationHint };

const DEFAULT_HINTS_BY_ID: Readonly<Record<string, LintRemediationHint>> = Object.freeze(
  Object.fromEntries(Object.values(DEFAULT_HINTS_BY_KEY).map((hint) => [hint.ruleId, hint])),
);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const loadLocalManifestOverrides = (rootDir: string | undefined): ReadonlyMap<string, LintRemediationHint> => {
  const overrides = new Map<string, LintRemediationHint>();
  if (!rootDir) return overrides;

  const candidates = [path.join(rootDir, 'rules/rfc-manifest.json'), path.join(rootDir, 'rfc-manifest.json')];
  const manifestPath = candidates.find((p) => fs.existsSync(p));
  if (!manifestPath) return overrides;

  try {
    const parsed: unknown = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    const rules = isRecord(parsed) ? parsed['rules'] : undefined;
    if (!Array.isArray(rules)) return overrides;

    for (const entry of rules) {
      if (!isRecord(entry)) continue;

      const id = entry['id'];
      const rawRef = entry['examplesRef'];
      if (typeof id !== 'string' || typeof rawRef !== 'string') continue;

      const examplesRef = rawRef.trim();
      if (!examplesRef) continue;

      const rawFix = entry['fixSuggestion'];
      const fixSuggestion = typeof rawFix === 'string' && rawFix.trim() ? rawFix.trim() : undefined;
      const hint: LintRemediationHint = {
        ruleId: id,
        examplesRef,
        ...(fixSuggestion === undefined ? {} : { fixSuggestion }),
      };

      overrides.set(id, hint);
      const astRule = entry['astRule'];
      if (typeof astRule === 'string' && astRule.trim()) overrides.set(astRule.trim(), hint);
    }
  } catch {
    return overrides;
  }
  return overrides;
};

/** Collects deduplicated offline `examplesRef` remediation hints for formatted lint violations. */
export const collectLintRemediationHints = (
  violations: readonly string[],
  rootDir?: string,
): readonly LintRemediationHint[] => {
  if (violations.length === 0) return [];
  const overrides = loadLocalManifestOverrides(rootDir);
  const seenIds = new Set<string>();
  const hints: LintRemediationHint[] = [];

  for (const violation of violations) {
    const astKey = classifyAstViolation(violation);
    const idMatch = /\b(RFC-\d{3}-[A-Z0-9-]+)\b/.exec(violation);
    const explicitId = idMatch?.[1];
    const hint =
      (explicitId ? overrides.get(explicitId) : undefined) ??
      (astKey ? overrides.get(astKey) : undefined) ??
      (explicitId ? DEFAULT_HINTS_BY_ID[explicitId] : undefined) ??
      (astKey ? DEFAULT_HINTS_BY_KEY[astKey] : undefined);

    if (!hint || seenIds.has(hint.ruleId)) continue;
    seenIds.add(hint.ruleId);
    hints.push(hint);
  }
  return hints;
};
