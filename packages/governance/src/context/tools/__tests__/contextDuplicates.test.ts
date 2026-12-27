import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { analyzeContextDuplicates, formatContextDuplicateReport } from '../contextDuplicates.ts';

describe('contextDuplicates', () => {
  it('detects exact duplicate lines, supports ignorePairs, and validates thresholds', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-ctx-dup-'));
    try {
      fs.mkdirSync(path.join(dir, 'docs'), { recursive: true });
      const line = 'Always verify build lint typecheck and unit tests after the final edit before reporting.';
      fs.writeFileSync(path.join(dir, 'docs/a.md'), `${line}\n`);
      fs.writeFileSync(path.join(dir, 'docs/b.md'), `${line}\n`);

      const hit = analyzeContextDuplicates(dir, {
        roots: ['docs'],
        extensions: ['.md'],
        minWords: 6,
        jaccardThreshold: 0.85,
        ignorePairs: [],
        followSymlinks: false,
      });
      assert.equal(hit.ok, false);
      assert.equal(hit.exact, 1);
      assert.match(formatContextDuplicateReport(hit, { verbose: true }), /EXACT similarity=1/);

      const ignored = analyzeContextDuplicates(dir, {
        roots: ['docs'],
        extensions: ['.md'],
        minWords: 6,
        jaccardThreshold: 0.85,
        ignorePairs: [{ a: 'docs/a.md', b: 'docs/b.md' }],
        followSymlinks: false,
      });
      assert.equal(ignored.ok, true);
      assert.equal(ignored.ignored, 1);

      assert.throws(() => analyzeContextDuplicates(dir, {
        roots: ['docs'], extensions: ['.md'], minWords: 0, jaccardThreshold: 0.8, ignorePairs: [], followSymlinks: false,
      }), RangeError);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
