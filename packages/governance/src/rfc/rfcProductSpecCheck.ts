import fs from 'node:fs';
import path from 'node:path';
import {
  isSpecRecord,
  specFail,
  validateInvariantEntry,
  type ProductSpecViolation,
} from './rfcProductSpecParser.ts';

export type { ProductSpecViolation };

const DEFAULT_SPEC_PATH = 'spec/product-spec.json';

/** Result returned by `validateProductSpecContract` (<50ms; 0ms skip when spec is absent). */
export interface ProductSpecCheckResult {
  readonly present: boolean;
  readonly skipped: boolean;
  readonly ok: boolean;
  readonly specPath: string;
  readonly invariantCount: number;
  readonly blockingChecked: number;
  readonly violations: readonly ProductSpecViolation[];
}

/** Optional path override for validating an opt-in RFC-005 thin product contract. */
export interface ProductSpecCheckOptions {
  readonly specPath?: string;
}

/** Validates an opt-in `spec/product-spec.json` contract and its 1:1 test-tag bindings (<50ms; 0ms skip if absent). */
export const validateProductSpecContract = (rootDir: string, options?: ProductSpecCheckOptions): ProductSpecCheckResult => {
  const specPath = options?.specPath ?? DEFAULT_SPEC_PATH;
  const absSpec = path.resolve(rootDir, specPath);
  if (!fs.existsSync(absSpec)) {
    return {
      present: false,
      skipped: true,
      ok: true,
      specPath,
      invariantCount: 0,
      blockingChecked: 0,
      violations: [],
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(fs.readFileSync(absSpec, 'utf8'));
  } catch (err) {
    const msg = `Invalid JSON in ${specPath}: ${err instanceof Error ? err.message : String(err)}`;
    return {
      present: true,
      skipped: false,
      ok: false,
      specPath,
      invariantCount: 0,
      blockingChecked: 0,
      violations: [specFail(msg)],
    };
  }

  if (!isSpecRecord(parsed)) {
    return {
      present: true,
      skipped: false,
      ok: false,
      specPath,
      invariantCount: 0,
      blockingChecked: 0,
      violations: [specFail(`${specPath} root must be a JSON object.`)],
    };
  }

  const violations: ProductSpecViolation[] = [];
  if (parsed['schemaVersion'] !== '1.0') violations.push(specFail(`${specPath} must declare "schemaVersion": "1.0".`));
  const rawInvariants = parsed['invariants'];

  if (!Array.isArray(rawInvariants) || rawInvariants.length === 0) {
    violations.push(specFail(`${specPath} must define a non-empty "invariants" array.`));
    return {
      present: true,
      skipped: false,
      ok: false,
      specPath,
      invariantCount: 0,
      blockingChecked: 0,
      violations,
    };
  }

  const seenIds = new Set<string>();
  const cache = new Map<string, string | null>();
  let blockingChecked = 0;

  for (let i = 0; i < rawInvariants.length; i += 1) {
    const res = validateInvariantEntry(rootDir, rawInvariants[i], i, seenIds, cache);
    if (res.checked) blockingChecked += 1;
    violations.push(...res.violations);
  }

  return {
    present: true,
    skipped: false,
    ok: violations.length === 0,
    specPath,
    invariantCount: rawInvariants.length,
    blockingChecked,
    violations,
  };
};
