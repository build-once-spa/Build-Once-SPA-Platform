import fs from 'node:fs';
import path from 'node:path';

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

/** Type guard for plain record objects. */
export const isSpecRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

/** Creates a `ProductSpecViolation` with optional binding metadata. */
export const specFail = (
  message: string,
  extra?: Omit<ProductSpecViolation, 'ruleId' | 'message'>,
): ProductSpecViolation => {
  return { ruleId: RULE_ID, message, ...extra };
};

const verifyBinding = (
  rootDir: string,
  id: string,
  testFile: string,
  testTag: string,
  cache: Map<string, string | null>,
): ProductSpecViolation | null => {
  const rootAbs = path.resolve(rootDir);
  const testAbs = path.resolve(rootAbs, testFile);
  if (!testAbs.startsWith(`${rootAbs}${path.sep}`)) {
    return specFail(`${id}: testFile "${testFile}" escapes repository root.`, {
      invariantId: id,
      testFile,
      testTag,
    });
  }

  let content = cache.get(testAbs);
  if (content === undefined) {
    content = fs.existsSync(testAbs) && fs.statSync(testAbs).isFile() ? fs.readFileSync(testAbs, 'utf8') : null;
    cache.set(testAbs, content);
  }

  if (content === null) return specFail(`${id}: bound testFile "${testFile}" does not exist.`, {
    invariantId: id,
    testFile,
    testTag,
  });
  if (!content.includes(testTag)) {
    return specFail(`${id}: bound testFile "${testFile}" does not contain testTag "${testTag}".`, {
      invariantId: id,
      testFile,
      testTag,
    });
  }

  return null;
};

/** Validates one product-spec invariant entry and its bound verification test tag. */
export const validateInvariantEntry = (
  rootDir: string,
  entry: unknown,
  index: number,
  seenIds: Set<string>,
  cache: Map<string, string | null>,
): { readonly checked: boolean; readonly violations: readonly ProductSpecViolation[] } => {
  if (!isSpecRecord(entry) || typeof entry['id'] !== 'string' || !INVARIANT_ID_RE.test(entry['id'].trim())) {
    return { checked: false, violations: [specFail(`invariants[${index}] must include a valid SPEC-(VIS|INT|BIZ|PERF|LAY|MED)-* id.`)] };
  }

  const id = entry['id'].trim();
  if (seenIds.has(id)) return { checked: false, violations: [specFail(`Duplicate invariant id "${id}".`, { invariantId: id })] };
  seenIds.add(id);

  const out: ProductSpecViolation[] = [];
  const prefix = INVARIANT_ID_RE.exec(id)?.[1];
  const expectedCat = prefix ? PREFIX_TO_CATEGORY[prefix] : undefined;
  const rawCat = typeof entry['category'] === 'string' ? entry['category'] : undefined;
  const category = rawCat === undefined ? undefined : DEPRECATED_CATEGORY_ALIASES[rawCat] ?? rawCat;
  if (category !== undefined && expectedCat && category !== expectedCat) {
    out.push(specFail(`${id}: category "${rawCat}" mismatches expected "${expectedCat}".`, { invariantId: id }));
  }

  const ver = isSpecRecord(entry['verification']) ? entry['verification'] : undefined;
  const rawFile = ver?.['testFile'] ?? entry['testFile'];
  const rawTag = ver?.['testTag'] ?? entry['testTag'];
  const testFile = typeof rawFile === 'string' && rawFile.trim().length > 0 ? rawFile.trim() : undefined;
  const testTag = typeof rawTag === 'string' && rawTag.trim().length > 0 ? rawTag.trim() : id;

  if (entry['blocking'] === false && !testFile) return { checked: false, violations: out };
  if (!testFile) {
    out.push(specFail(`${id}: blocking invariant must specify verification.testFile (or testFile).`, { invariantId: id }));
    return { checked: false, violations: out };
  }

  const err = verifyBinding(rootDir, id, testFile, testTag, cache);
  if (err) out.push(err);
  return { checked: true, violations: out };
};
