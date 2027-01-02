import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  evaluateProductSpecFindings,
  runRfcScore,
  validateProductSpecContract,
} from '../index.ts';
import type { RfcFetchLike } from '../index.ts';

function createTempRepo(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'product-spec-test-'));
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(dir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content, 'utf8');
  }
  return dir;
}

const MINIMAL_MANIFEST = {
  schemaVersion: '1.0',
  version: 'v2.11',
  name: 'Minimal Test Manifest',
  defaultThresholds: { failUnder: 85, warnUnder: 95, failOnMust: true },
  rules: [],
};

describe('validateProductSpecContract (RFC-005 opt-in thin product contract)', () => {
  it('should skip cleanly in <5ms with zero violations when spec/product-spec.json is absent', () => {
    const root = createTempRepo({ 'src/index.ts': 'export const ok = true;\n' });
    const start = performance.now();
    const res = validateProductSpecContract(root);
    const elapsedMs = performance.now() - start;

    assert.equal(res.present, false);
    assert.equal(res.skipped, true);
    assert.equal(res.ok, true);
    assert.equal(res.violations.length, 0);
    assert.ok(elapsedMs < 50, `Expected instant skip (<50ms), took ${elapsedMs.toFixed(2)}ms`);
    assert.deepEqual(evaluateProductSpecFindings(root, false), []);
  });

  it('should pass canonical RFC-005 verification bindings and flat shorthand bindings in <50ms', () => {
    const root = createTempRepo({
      'spec/product-spec.json': JSON.stringify({
        schemaVersion: '1.0',
        product: 'Demo Surface',
        surfaces: ['desktop-web', 'mobile-web'],
        invariants: [
          {
            id: 'SPEC-VIS-001',
            category: 'visual',
            title: 'Zero horizontal overflow',
            contract: 'Zero horizontal overflow at 390px and 1280px.',
            blocking: true,
            verification: { testFile: 'tests/demo.e2e.test.ts', testTag: 'SPEC-VIS-001' },
          },
          {
            id: 'SPEC-INT-001',
            category: 'interaction',
            title: 'Roving keyboard tabs',
            contract: 'Arrow keys rove across tabs.',
            testFile: 'tests/demo.e2e.test.ts',
            testTag: '[SPEC-INT-001]',
          },
          {
            id: 'SPEC-BIZ-001',
            category: 'business',
            title: 'Advisory upcoming contract',
            contract: 'Non-blocking contract allowed without testFile.',
            blocking: false,
          },
        ],
      }),
      'tests/demo.e2e.test.ts':
        "it('zero overflow [SPEC-VIS-001]', () => {});\nit('roving keyboard [SPEC-INT-001]', () => {});\n",
    });

    const start = performance.now();
    const res = validateProductSpecContract(root);
    const elapsedMs = performance.now() - start;

    assert.equal(res.present, true);
    assert.equal(res.skipped, false);
    assert.equal(res.ok, true);
    assert.equal(res.invariantCount, 3);
    assert.equal(res.blockingChecked, 2);
    assert.equal(res.violations.length, 0);
    assert.ok(elapsedMs < 50, `Expected validation <50ms, took ${elapsedMs.toFixed(2)}ms`);
  });

  it('should reject malformed JSON, wrong schemaVersion, duplicate IDs, category mismatch, missing testFile, missing testTag, and path traversal', () => {
    const malformedRoot = createTempRepo({ 'spec/product-spec.json': '{ broken json' });
    const malformed = validateProductSpecContract(malformedRoot);
    assert.equal(malformed.ok, false);
    assert.match(malformed.violations[0]?.message ?? '', /Invalid JSON/);

    const badRoot = createTempRepo({
      'spec/product-spec.json': JSON.stringify({
        schemaVersion: '2.0',
        invariants: [
          {
            id: 'SPEC-VIS-001',
            category: 'business',
            verification: { testFile: 'tests/missing.test.ts', testTag: 'SPEC-VIS-001' },
          },
          {
            id: 'SPEC-VIS-001',
            category: 'visual',
            verification: { testFile: 'tests/ok.test.ts' },
          },
          {
            id: 'SPEC-INT-001',
            category: 'interaction',
            verification: { testFile: 'tests/ok.test.ts', testTag: 'SPEC-INT-999' },
          },
          {
            id: 'SPEC-BIZ-001',
            category: 'business',
            verification: { testFile: '../outside.test.ts', testTag: 'SPEC-BIZ-001' },
          },
          { id: 'SPEC-PERF-001', category: 'performance' },
          { id: 'BAD-ID' },
        ],
      }),
      'tests/ok.test.ts': "it('contains nothing matching', () => {});\n",
    });

    const res = validateProductSpecContract(badRoot);
    assert.equal(res.ok, false);
    const joined = res.violations.map((v) => v.message).join('\n');
    assert.match(joined, /schemaVersion/);
    assert.match(joined, /mismatches expected "visual"/);
    assert.match(joined, /does not exist/);
    assert.match(joined, /Duplicate invariant id/);
    assert.match(joined, /does not contain testTag "SPEC-INT-999"/);
    assert.match(joined, /escapes repository root/);
    assert.match(joined, /must specify verification\.testFile/);
    assert.match(joined, /valid SPEC-\(VIS\|INT\|BIZ\|PERF\|LAY\|MED\)-\* id/);
  });

  it('should wire opt-in RFC-005 violations into runRfcScore only when spec/product-spec.json exists', async () => {
    const fetchImpl: RfcFetchLike = async () => ({
      ok: true,
      status: 200,
      text: async () => JSON.stringify(MINIMAL_MANIFEST),
    });

    const noSpecRoot = createTempRepo({ 'src/clean.ts': 'export const value = 1;\n' });
    const noSpecReport = await runRfcScore({
      rootDir: noSpecRoot,
      files: ['src/clean.ts'],
      fetchImpl,
    });
    assert.equal(noSpecReport.ok, true);
    assert.equal(noSpecReport.mustFindings, 0);

    const brokenSpecRoot = createTempRepo({
      'src/clean.ts': 'export const value = 1;\n',
      'spec/product-spec.json': JSON.stringify({
        schemaVersion: '1.0',
        invariants: [
          {
            id: 'SPEC-VIS-001',
            category: 'visual',
            verification: { testFile: 'tests/e2e.test.ts', testTag: 'SPEC-VIS-001' },
          },
        ],
      }),
      'tests/e2e.test.ts': "it('missing tag', () => {});\n",
    });

    const brokenReport = await runRfcScore({
      rootDir: brokenSpecRoot,
      files: ['src/clean.ts'],
      fetchImpl,
    });
    assert.equal(brokenReport.ok, false);
    assert.equal(brokenReport.mustFindings, 1);
    assert.equal(brokenReport.findings[0]?.ruleId, 'RFC-005-PRODUCT-SPEC-CONTRACT');
    assert.equal(brokenReport.findings[0]?.rfc, 'RFC-005');
  });
});
