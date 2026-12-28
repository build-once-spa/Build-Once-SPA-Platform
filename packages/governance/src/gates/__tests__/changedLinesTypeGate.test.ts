import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { evaluateChangedLinesTypeGate } from '../changedLinesTypeGate.ts';

describe('changedLinesTypeGate', () => {
  it('blocks unticketed any/@ts-*, missing handler schema validation, and low test-coupled ratio', () => {
    const directive = `@ts-${'ignore'}`;
    const diff = [
      '+++ b/src/controllers/userController.ts',
      '@@ -1,0 +1,4 @@',
      '+export function handleUser(input: any) {',
      `+  // ${directive}`,
      '+  return JSON.parse(input) as Record<string, string>;',
      '+}',
    ].join('\n');

    const failReport = evaluateChangedLinesTypeGate({
      diffText: diff,
      fileContents: {
        'src/controllers/userController.ts': 'export function handleUser(input: unknown) { return input; }',
      },
      existingTestFiles: [],
    });

    assert.equal(failReport.schemaVersion, '1.0');
    assert.equal(failReport.ok, false);
    assert.equal(failReport.exitCode, 1);
    assert.equal(failReport.testCoupledRatio, 0);
    assert.ok(failReport.violations.some((v) => v.includes('RFC-001-TS-NO-ANY')));
    assert.ok(failReport.violations.some((v) => v.includes('@ts-* suppression')));
    assert.ok(failReport.violations.some((v) => v.includes('schema/input validation')));
    assert.ok(failReport.violations.some((v) => v.includes('test-coupled ratio')));

    const passReport = evaluateChangedLinesTypeGate({
      diffText: '+++ b/src/controllers/userController.ts\n@@ -1,0 +1,2 @@\n+export function handleUser(raw: string) { return validateUser(raw); }\n',
      fileContents: {
        'src/controllers/userController.ts': 'export function handleUser(raw: string) { return validateUser(raw); }',
      },
      existingTestFiles: ['src/controllers/__tests__/userController.test.ts'],
    });
    assert.equal(passReport.ok, true);
    assert.equal(passReport.exitCode, 0);
    assert.equal(passReport.testCoupledRatio, 1);
  });
});
