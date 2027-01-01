import path from 'node:path';
import { SOPH_LANGUAGE } from './sophLanguageRegistries.ts';
import type { SophLanguage } from './types.ts';

interface SophPatternRule {
  readonly id: string;
  readonly regex: RegExp;
  readonly weight: number;
}

const EXTENSION_LANGUAGE_MAP: Readonly<Record<string, SophLanguage>> = Object.freeze({
  '.ts': SOPH_LANGUAGE.TYPESCRIPT,
  '.tsx': SOPH_LANGUAGE.TYPESCRIPT,
  '.mts': SOPH_LANGUAGE.TYPESCRIPT,
  '.cts': SOPH_LANGUAGE.TYPESCRIPT,
  '.js': SOPH_LANGUAGE.JAVASCRIPT,
  '.jsx': SOPH_LANGUAGE.JAVASCRIPT,
  '.mjs': SOPH_LANGUAGE.JAVASCRIPT,
  '.cjs': SOPH_LANGUAGE.JAVASCRIPT,
  '.py': SOPH_LANGUAGE.PYTHON,
  '.go': SOPH_LANGUAGE.GO,
  '.java': SOPH_LANGUAGE.JAVA,
  '.rs': SOPH_LANGUAGE.RUST,
});

const SHARED_PENALTY_RULES: readonly SophPatternRule[] = Object.freeze([
  { id: 'anti:todo-fixme', regex: /\b(?:TODO|FIXME)\b/g, weight: -0.5 },
  { id: 'anti:eval-call', regex: /\beval\s*\(/g, weight: -2 },
]);

const LANGUAGE_RULES: Readonly<Record<SophLanguage, readonly SophPatternRule[]>> = Object.freeze({
  [SOPH_LANGUAGE.TYPESCRIPT]: [
    { id: 'ts:readonly-modifier', regex: /\breadonly\b/g, weight: 0.5 },
    { id: 'ts:type-guard', regex: /\b\w+\s+is\s+\w+/g, weight: 1.5 },
    { id: 'ts:satisfies', regex: /\bsatisfies\b/g, weight: 1 },
    { id: 'ts:object-freeze', regex: /\bObject\.freeze\b/g, weight: 1 },
    { id: 'ts:anti-as-any', regex: /\bas\s+any\b/g, weight: -2 },
    ...SHARED_PENALTY_RULES,
  ],
  [SOPH_LANGUAGE.JAVASCRIPT]: [
    { id: 'js:object-freeze', regex: /\bObject\.freeze\b/g, weight: 1 },
    { id: 'js:strict-eq', regex: /===/g, weight: 0.25 },
    { id: 'js:esm-export', regex: /\bexport\s+(?:const|function|class)\b/g, weight: 0.5 },
    ...SHARED_PENALTY_RULES,
  ],
  [SOPH_LANGUAGE.PYTHON]: [
    { id: 'py:type-hint-return', regex: /->\s*[A-Za-z_][\w[\], ]*:/g, weight: 1 },
    { id: 'py:dataclass', regex: /@dataclass\b/g, weight: 1.5 },
    { id: 'py:protocol', regex: /\bProtocol\b/g, weight: 1.5 },
    { id: 'py:anti-bare-except', regex: /\bexcept\s*:/g, weight: -1.5 },
    ...SHARED_PENALTY_RULES,
  ],
  [SOPH_LANGUAGE.GO]: [
    { id: 'go:errors-is-as', regex: /\berrors\.(?:Is|As)\b/g, weight: 1 },
    { id: 'go:interface', regex: /\btype\s+\w+\s+interface\b/g, weight: 1.5 },
    { id: 'go:context', regex: /\bcontext\.Context\b/g, weight: 1 },
    ...SHARED_PENALTY_RULES,
  ],
  [SOPH_LANGUAGE.JAVA]: [
    { id: 'java:record', regex: /\brecord\s+\w+/g, weight: 1.5 },
    { id: 'java:sealed', regex: /\bsealed\s+(?:interface|class)\b/g, weight: 1.5 },
    { id: 'java:optional', regex: /\bOptional\s*</g, weight: 1 },
    ...SHARED_PENALTY_RULES,
  ],
  [SOPH_LANGUAGE.RUST]: [
    { id: 'rs:result-option', regex: /\b(?:Result|Option)\s*</g, weight: 1 },
    { id: 'rs:trait-impl', regex: /\b(?:trait|impl)\s+\w+/g, weight: 1.5 },
    { id: 'rs:anti-unwrap', regex: /\.unwrap\(\)/g, weight: -1 },
    ...SHARED_PENALTY_RULES,
  ],
  [SOPH_LANGUAGE.UNKNOWN]: SHARED_PENALTY_RULES,
});

/** Detects the language for a file path, honoring an explicit override when provided. */
export const detectSophLanguage = (filePath: string, explicit?: SophLanguage): SophLanguage => {
  if (explicit !== undefined) return explicit;
  const ext = path.extname(filePath).toLowerCase();
  return EXTENSION_LANGUAGE_MAP[ext] ?? SOPH_LANGUAGE.UNKNOWN;
};

/** Scores language-aware sophistication patterns in source text deterministically. */
export const scoreLanguageSophistication = (
  language: SophLanguage,
  content: string,
): { readonly score: number; readonly matchedPatterns: readonly string[] } => {
  const rules = LANGUAGE_RULES[language];
  let score = 0;
  const matchedPatterns: string[] = [];

  for (const rule of rules) {
    const matches = content.match(rule.regex);
    if (matches !== null && matches.length > 0) {
      score += matches.length * rule.weight;
      matchedPatterns.push(rule.id);
    }
  }

  return {
    score: Number(score.toFixed(4)),
    matchedPatterns,
  };
};
