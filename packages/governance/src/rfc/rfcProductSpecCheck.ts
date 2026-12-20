import fs from 'node:fs';
import path from 'node:path';

const DEFAULT_SPEC_PATH = 'spec/product-spec.json';
const RULE_ID = 'RFC-005-PRODUCT-SPEC-CONTRACT';
const INVARIANT_ID_RE = /^SPEC-(VIS|INT|BIZ|PERF|LAY|MED)-[A-Z0-9-]+$/;
const PREFIX_TO_CATEGORY: Readonly<Record<string, string>> = Object.freeze({
  VIS: 'visual', INT: 'interaction', BIZ: 'business', PERF: 'performance', LAY: 'layout', MED: 'media',
});

/** @deprecated Legacy category spellings still accepted; sunset at @build-once-spa/governance 0.2.0 (use the canonical value). */
const DEPRECATED_CATEGORY_ALIASES: Readonly<Record<string, string>> = Object.freeze({
  'business-logic': 'business',
});

/** Single schema or test-binding violation detected in an opt-in RFC-005 product spec. */
export interface ProductSpecViolation {
  readonly ruleId: string;
  readonly message: string;
  readonly invariantId?: string;
  readonly testFile?: string;
  readonly testTag?: string;
}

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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function fail(message: string, extra?: Omit<ProductSpecViolation, 'ruleId' | 'message'>): ProductSpecViolation {
  return { ruleId: RULE_ID, message, ...extra };
}

function verifyBinding(
  rootDir: string,
  id: string,
  testFile: string,
  testTag: string,
  cache: Map<string, string | null>,
): ProductSpecViolation | null {
  const rootAbs = path.resolve(rootDir);
  const testAbs = path.resolve(rootAbs, testFile);
  if (!testAbs.startsWith(`${rootAbs}${path.sep}`)) {
    return fail(`${id}: testFile "${testFile}" escapes repository root.`, { invariantId: id, testFile, testTag });
  }

  let content = cache.get(testAbs);
  if (content === undefined) {
    content = fs.existsSync(testAbs) && fs.statSync(testAbs).isFile() ? fs.readFileSync(testAbs, 'utf8') : null;
    cache.set(testAbs, content);
  }

  if (content === null) return fail(`${id}: bound testFile "${testFile}" does not exist.`, { invariantId: id, testFile, testTag });
  if (!content.includes(testTag)) {
    return fail(`${id}: bound testFile "${testFile}" does not contain testTag "${testTag}".`, { invariantId: id, testFile, testTag });
  }

  return null;
}

function validateInvariantEntry(
  rootDir: string,
  entry: unknown,
  index: number,
  seenIds: Set<string>,
  cache: Map<string, string | null>,
): { readonly checked: boolean; readonly violations: readonly ProductSpecViolation[] } {
  if (!isRecord(entry) || typeof entry['id'] !== 'string' || !INVARIANT_ID_RE.test(entry['id'].trim())) {
    return { checked: false, violations: [fail(`invariants[${index}] must include a valid SPEC-(VIS|INT|BIZ|PERF|LAY|MED)-* id.`)] };
  }

  const id = entry['id'].trim();
  if (seenIds.has(id)) return { checked: false, violations: [fail(`Duplicate invariant id "${id}".`, { invariantId: id })] };
  seenIds.add(id);

  const out: ProductSpecViolation[] = [];
  const prefix = INVARIANT_ID_RE.exec(id)?.[1];
  const expectedCat = prefix ? PREFIX_TO_CATEGORY[prefix] : undefined;
  const rawCat = typeof entry['category'] === 'string' ? entry['category'] : undefined;
  const category = rawCat === undefined ? undefined : DEPRECATED_CATEGORY_ALIASES[rawCat] ?? rawCat;
  if (category !== undefined && expectedCat && category !== expectedCat) {
    out.push(fail(`${id}: category "${rawCat}" mismatches expected "${expectedCat}".`, { invariantId: id }));
  }

  const ver = isRecord(entry['verification']) ? entry['verification'] : undefined;
  const rawFile = ver?.['testFile'] ?? entry['testFile'];
  const rawTag = ver?.['testTag'] ?? entry['testTag'];
  const testFile = typeof rawFile === 'string' && rawFile.trim().length > 0 ? rawFile.trim() : undefined;
  const testTag = typeof rawTag === 'string' && rawTag.trim().length > 0 ? rawTag.trim() : id;

  if (entry['blocking'] === false && !testFile) return { checked: false, violations: out };
  if (!testFile) {
    out.push(fail(`${id}: blocking invariant must specify verification.testFile (or testFile).`, { invariantId: id }));
    return { checked: false, violations: out };
  }

  const err = verifyBinding(rootDir, id, testFile, testTag, cache);
  if (err) out.push(err);
  return { checked: true, violations: out };
}

/** Validates an opt-in `spec/product-spec.json` contract and its 1:1 test-tag bindings (<50ms; 0ms skip if absent). */
export function validateProductSpecContract(rootDir: string, options?: ProductSpecCheckOptions): ProductSpecCheckResult {
  const specPath = options?.specPath ?? DEFAULT_SPEC_PATH;
  const absSpec = path.resolve(rootDir, specPath);
  if (!fs.existsSync(absSpec)) {
    return { present: false, skipped: true, ok: true, specPath, invariantCount: 0, blockingChecked: 0, violations: [] };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(fs.readFileSync(absSpec, 'utf8'));
  } catch (err) {
    const msg = `Invalid JSON in ${specPath}: ${err instanceof Error ? err.message : String(err)}`;
    return { present: true, skipped: false, ok: false, specPath, invariantCount: 0, blockingChecked: 0, violations: [fail(msg)] };
  }

  if (!isRecord(parsed)) {
    return { present: true, skipped: false, ok: false, specPath, invariantCount: 0, blockingChecked: 0, violations: [fail(`${specPath} root must be a JSON object.`)] };
  }

  const violations: ProductSpecViolation[] = [];
  if (parsed['schemaVersion'] !== '1.0') violations.push(fail(`${specPath} must declare "schemaVersion": "1.0".`));
  const rawInvariants = parsed['invariants'];
  if (!Array.isArray(rawInvariants) || rawInvariants.length === 0) {
    violations.push(fail(`${specPath} must define a non-empty "invariants" array.`));
    return { present: true, skipped: false, ok: false, specPath, invariantCount: 0, blockingChecked: 0, violations };
  }

  const seenIds = new Set<string>();
  const cache = new Map<string, string | null>();
  let blockingChecked = 0;

  for (let i = 0; i < rawInvariants.length; i += 1) {
    const res = validateInvariantEntry(rootDir, rawInvariants[i], i, seenIds, cache);
    if (res.checked) blockingChecked += 1;
    violations.push(...res.violations);
  }

  return { present: true, skipped: false, ok: violations.length === 0, specPath, invariantCount: rawInvariants.length, blockingChecked, violations };
}
