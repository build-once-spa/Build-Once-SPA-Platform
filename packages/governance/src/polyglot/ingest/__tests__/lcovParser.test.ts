import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseLcovCoverage } from '../lcovParser.ts';

describe('lcovParser', () => {
  it('parses lcov reports with summary counters and DA/BRDA fallbacks', () => {
    const lcov = [
      'TN:go-service',
      'SF:/repo/pkg/handler.go',
      'FNF:1',
      'FNH:1',
      'LF:20',
      'LH:18',
      'BRF:8',
      'BRH:6',
      'end_of_record',
      'SF:pkg/util.go',
      'DA:1,1',
      'DA:2,0',
      'BRDA:2,0,0,1',
      'BRDA:2,0,1,-',
      'end_of_record',
    ].join('\n');

    const report = parseLcovCoverage(lcov, '/repo');
    assert.equal(report.format, 'lcov');
    assert.equal(report.files.length, 2);
    assert.equal(report.files[0]?.file, 'pkg/handler.go');
    assert.equal(report.totals.linesPct, 86.36);
    assert.equal(report.totals.branchesPct, 70);
    assert.equal(report.totals.funcsPct, 100);

    assert.throws(() => parseLcovCoverage(''), /empty/);
  });
});
