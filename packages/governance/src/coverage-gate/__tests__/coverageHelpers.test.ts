import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { expandSimpleGlob, parseCoverageTotals } from '../coverageHelpers.ts';

function withTempDir(run: (dir: string) => void): void {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'coverage-helpers-'));
  try {
    run(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

describe('expandSimpleGlob & parseCoverageTotals', () => {
  it('expands recursive ** globs across nested __tests__ directories', () => {
    withTempDir((dir) => {
      fs.mkdirSync(path.join(dir, 'packages/gov/src/__tests__'), { recursive: true });
      fs.mkdirSync(path.join(dir, 'packages/gov/src/cli/core/__tests__'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'packages/gov/src/__tests__/a.test.ts'), '');
      fs.writeFileSync(path.join(dir, 'packages/gov/src/cli/core/__tests__/b.test.ts'), '');

      const matched = expandSimpleGlob('packages/*/src/**/__tests__/*.test.ts', dir);
      assert.deepEqual(matched, [
        'packages/gov/src/__tests__/a.test.ts',
        'packages/gov/src/cli/core/__tests__/b.test.ts',
      ]);
    });
  });

  it('parses all files line, branch, and function coverage totals', () => {
    const parsed = parseCoverageTotals('all files | 95.12 | 82.50 | 98.00 |');
    assert.deepEqual(parsed, { linesPct: 95.12, branchesPct: 82.5, funcsPct: 98 });
    assert.equal(parseCoverageTotals('no table'), null);
  });
});
