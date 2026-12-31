import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { loadPolyglotCoverage, parsePolyglotCoverage } from '../coverageLoader.ts';

describe('coverageLoader', () => {
  it('loads and aggregates multiple polyglot coverage reports and fails closed when missing', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-cov-loader-'));
    try {
      fs.writeFileSync(path.join(dir, 'a.info'), 'SF:a.py\nLF:10\nLH:9\nBRF:4\nBRH:4\nend_of_record\n');
      fs.writeFileSync(path.join(dir, 'b.xml'), '<coverage lines-valid="10" lines-covered="7" branches-valid="4" branches-covered="2"></coverage>');

      const single = parsePolyglotCoverage('lcov', 'SF:x.go\nLF:4\nLH:4\nend_of_record\n');
      assert.equal(single.totals.linesPct, 100);

      const merged = loadPolyglotCoverage(dir, [
        { format: 'lcov', filePath: 'a.info' },
        { format: 'cobertura', filePath: 'b.xml' },
      ]);
      assert.equal(merged.linesHit, 16);
      assert.equal(merged.linesTotal, 20);
      assert.equal(merged.totals.linesPct, 80);
      assert.equal(merged.totals.branchesPct, 75);

      assert.throws(() => loadPolyglotCoverage(dir, [{ format: 'lcov', filePath: 'missing.info' }]), /not found/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
