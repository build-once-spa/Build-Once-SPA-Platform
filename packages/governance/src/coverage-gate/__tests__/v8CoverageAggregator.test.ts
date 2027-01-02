import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { pathToFileURL } from 'node:url';
import { aggregateV8Coverage } from '../v8CoverageAggregator.ts';

function withTempDir(run: (dir: string) => void): void {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-v8-agg-'));
  try {
    run(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

describe('aggregateV8Coverage', () => {
  it('merges V8 coverage across multiple worker files and filters by includes/excludes', () => {
    withTempDir((dir) => {
      const srcDir = path.join(dir, 'packages/demo/src');
      const covDir = path.join(dir, 'cov');
      fs.mkdirSync(srcDir, { recursive: true });
      fs.mkdirSync(covDir, { recursive: true });

      const modPath = path.join(srcDir, 'calc.ts');
      const source = [
        'export const pick = (flag: boolean): number => {',
        '  if (flag) return 1;',
        '  return 2;',
        '};',
        '',
      ].join('\n');
      fs.writeFileSync(modPath, source);

      const url = pathToFileURL(modPath).href;
      const fnStart = source.indexOf('(');
      const ifStart = source.indexOf('if');
      const ret2Start = source.indexOf('return 2');

      fs.writeFileSync(
        path.join(covDir, 'coverage-1.json'),
        JSON.stringify({
          result: [
            {
              url,
              functions: [
                {
                  functionName: '', ranges: [{
                    startOffset: 0,
                    endOffset: source.length,
                    count: 1,
                  }]
                },
                {
                  functionName: 'pick',
                  ranges: [
                    { startOffset: fnStart, endOffset: source.length - 2, count: 1 },
                    { startOffset: ifStart, endOffset: ret2Start - 3, count: 1 },
                    { startOffset: ret2Start, endOffset: source.length - 3, count: 0 },
                  ],
                },
              ],
            },
          ],
        }),
      );

      fs.writeFileSync(
        path.join(covDir, 'coverage-2.json'),
        JSON.stringify({
          result: [
            {
              url,
              functions: [
                {
                  functionName: '', ranges: [{
                    startOffset: 0,
                    endOffset: source.length,
                    count: 1,
                  }]
                },
                {
                  functionName: 'pick',
                  ranges: [
                    { startOffset: fnStart, endOffset: source.length - 2, count: 1 },
                    { startOffset: ifStart, endOffset: ret2Start - 3, count: 0 },
                    { startOffset: ret2Start, endOffset: source.length - 3, count: 1 },
                  ],
                },
              ],
            },
          ],
        }),
      );

      const totals = aggregateV8Coverage({
        v8CoverageDir: covDir,
        cwd: dir,
        includes: ['packages/*/src/**'],
        excludes: ['**/__tests__/**'],
      });
      assert.deepEqual(totals, { linesPct: 100, branchesPct: 100, funcsPct: 100 });

      const empty = aggregateV8Coverage({
        v8CoverageDir: covDir,
        cwd: dir,
        includes: ['other/**'],
      });
      assert.equal(empty, null);
    });
  });
});
