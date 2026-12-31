import type { PolyglotCoverageFormat, PolyglotLinterKind } from './types.ts';

/** Closed-world registry of supported polyglot coverage report formats. */
export const POLYGLOT_COVERAGE_FORMAT: Readonly<Record<'LCOV' | 'JACOCO' | 'COBERTURA', PolyglotCoverageFormat>> = {
  LCOV: 'lcov',
  JACOCO: 'jacoco',
  COBERTURA: 'cobertura',
} as const;

const COVERAGE_FORMAT_VALUES: readonly PolyglotCoverageFormat[] = [
  POLYGLOT_COVERAGE_FORMAT.LCOV,
  POLYGLOT_COVERAGE_FORMAT.JACOCO,
  POLYGLOT_COVERAGE_FORMAT.COBERTURA,
];

/** Type guard for supported polyglot coverage report formats. */
export const isPolyglotCoverageFormat = (value: string): value is PolyglotCoverageFormat => {
  return COVERAGE_FORMAT_VALUES.some((item) => item === value);
};

/** Closed-world registry of supported native linter output adapters. */
export const POLYGLOT_LINTER_KIND: Readonly<Record<'GO_VET' | 'RUFF' | 'SPOTBUGS', PolyglotLinterKind>> = {
  GO_VET: 'go-vet',
  RUFF: 'ruff',
  SPOTBUGS: 'spotbugs',
} as const;

const LINTER_KIND_VALUES: readonly PolyglotLinterKind[] = [
  POLYGLOT_LINTER_KIND.GO_VET,
  POLYGLOT_LINTER_KIND.RUFF,
  POLYGLOT_LINTER_KIND.SPOTBUGS,
];

/** Type guard for supported native linter adapters. */
export const isPolyglotLinterKind = (value: string): value is PolyglotLinterKind => {
  return LINTER_KIND_VALUES.some((item) => item === value);
};
