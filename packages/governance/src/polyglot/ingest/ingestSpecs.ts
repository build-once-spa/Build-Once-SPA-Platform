import path from 'node:path';
import {
  isPolyglotCoverageFormat,
  isPolyglotLinterKind,
  POLYGLOT_COVERAGE_FORMAT,
  POLYGLOT_LINTER_KIND,
} from './ingestRegistries.ts';
import type { CoverageAdapterInput, LinterAdapterInput } from './types.ts';

const COVERAGE_VALUES = [
  POLYGLOT_COVERAGE_FORMAT.LCOV,
  POLYGLOT_COVERAGE_FORMAT.JACOCO,
  POLYGLOT_COVERAGE_FORMAT.COBERTURA,
];

const LINTER_VALUES = [
  POLYGLOT_LINTER_KIND.GO_VET,
  POLYGLOT_LINTER_KIND.RUFF,
  POLYGLOT_LINTER_KIND.SPOTBUGS,
];

/** Normalizes a raw artifact path or `file://` URI relative to `rootDir`. */
export const normalizeIngestPath = (rawPath: string | undefined, rootDir?: string): string => {
  if (!rawPath) return 'unknown';

  const cleaned = rawPath.replace(/^file:\/\//i, '').replace(/\\/g, '/').trim();
  if (!cleaned) return 'unknown';
  if (!rootDir || !path.isAbsolute(cleaned)) {
    return cleaned.replace(/^\.\//, '');
  }

  return path.relative(rootDir, cleaned).replace(/\\/g, '/');
};

const parsePrefixedAdapterSpec = <K extends string>(
  raw: string,
  guard: (candidate: string) => candidate is K,
  kindLabel: string,
  allowedValues: readonly string[],
): { readonly kind: K; readonly filePath: string } => {
  const colonIdx = raw.indexOf(':');
  if (colonIdx <= 0) {
    throw new Error(
      `Invalid ${kindLabel} spec "${raw}". Expected "<format>:<path>" where format is one of: ${allowedValues.join(', ')}.`,
    );
  }

  const prefix = raw.slice(0, colonIdx).trim().toLowerCase();
  const filePath = raw.slice(colonIdx + 1).trim();
  if (!guard(prefix)) {
    throw new Error(`Unsupported ${kindLabel} format "${prefix}". Allowed: ${allowedValues.join(', ')}.`);
  }
  if (!filePath) {
    throw new Error(`Missing file path in ${kindLabel} spec "${raw}".`);
  }

  return { kind: prefix, filePath };
};

/** Parses `--coverage <lcov|jacoco|cobertura>:<path>` values. */
export const parseCoverageAdapterInput = (raw: string): CoverageAdapterInput => {
  const parsed = parsePrefixedAdapterSpec(raw, isPolyglotCoverageFormat, 'coverage', COVERAGE_VALUES);
  return { format: parsed.kind, filePath: parsed.filePath };
};

/** Parses `--linter <go-vet|ruff|spotbugs>:<path>` values. */
export const parseLinterAdapterInput = (raw: string): LinterAdapterInput => {
  const parsed = parsePrefixedAdapterSpec(raw, isPolyglotLinterKind, 'linter', LINTER_VALUES);
  return { linter: parsed.kind, filePath: parsed.filePath };
};

/** Resolves `--sarif`, `--sarif-in`, `--coverage`, and `--linter` inputs with config fallbacks. */
export const resolvePolyglotIngestOptions = (
  sarifFlags: readonly string[] | undefined,
  sarifInFlags: readonly string[] | undefined,
  coverageFlags: readonly string[] | undefined,
  linterFlags: readonly string[] | undefined,
  cfg: { readonly sarifIn: readonly string[]; readonly coverageIn: readonly string[]; readonly lintersIn: readonly string[] },
): {
  readonly sarifIn?: readonly string[];
  readonly coverageIn?: readonly CoverageAdapterInput[];
  readonly lintersIn?: readonly LinterAdapterInput[];
} => {
  const sarifCombined = [...(sarifFlags ?? []), ...(sarifInFlags ?? [])];
  const sarifIn = sarifCombined.length > 0 ? sarifCombined : (cfg.sarifIn.length > 0 ? cfg.sarifIn : undefined);
  const rawCoverage = coverageFlags ?? (cfg.coverageIn.length > 0 ? cfg.coverageIn : undefined);
  const rawLinters = linterFlags ?? (cfg.lintersIn.length > 0 ? cfg.lintersIn : undefined);

  return {
    ...(sarifIn === undefined ? {} : { sarifIn }),
    ...(rawCoverage === undefined ? {} : { coverageIn: rawCoverage.map(parseCoverageAdapterInput) }),
    ...(rawLinters === undefined ? {} : { lintersIn: rawLinters.map(parseLinterAdapterInput) }),
  };
};
