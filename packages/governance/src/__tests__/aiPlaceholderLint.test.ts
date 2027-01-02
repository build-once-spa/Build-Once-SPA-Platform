import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { runRfcLint } from '../index.ts';

describe('RFC-004 §3.6 deterministic AI placeholder-stub lint guard', () => {
  it('should flag unimplemented TODO stub comments and Not implemented throws in production files while ignoring tests', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rfc004-lint-'));
    try {
      const srcDir = path.join(tmpDir, 'src');
      const testDir = path.join(tmpDir, 'src', '__tests__');
      fs.mkdirSync(testDir, { recursive: true });

      const badCommentFile = path.join(srcDir, 'stubComment.ts');
      fs.writeFileSync(
        badCommentFile,
        [
          'export function compute(x: number): number {',
          '  // TODO: implement real calculation',
          '  return x;',
          '}',
        ].join('\n'),
        'utf8',
      );

      const badThrowFile = path.join(srcDir, 'stubThrow.ts');
      fs.writeFileSync(
        badThrowFile,
        ['export function sync(): void {', "  throw new Error('Not implemented yet');", '}'].join('\n'),
        'utf8',
      );

      const testFile = path.join(testDir, 'allowed.test.ts');
      fs.writeFileSync(
        testFile,
        ['export function fakeStub(): void {', "  throw new Error('Not implemented in mock');", '}'].join('\n'),
        'utf8',
      );

      const report = await runRfcLint({ rootDir: tmpDir });
      assert.equal(report.ok, false);
      assert.ok(report.violations.some((v) => v.includes('stubComment.ts:2') && v.includes('RFC-004 §3.6')));
      assert.ok(report.violations.some((v) => v.includes('stubThrow.ts:2') && v.includes('RFC-004 §3.6')));
      assert.equal(report.violations.some((v) => v.includes('allowed.test.ts')), false);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
