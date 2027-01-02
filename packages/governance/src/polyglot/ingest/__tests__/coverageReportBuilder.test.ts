import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildCoverageReport, parseNonNegativeInt, parseXmlAttr } from '../coverageReportBuilder.ts';

describe('coverageReportBuilder', () => {
  it('parses attributes/integers and builds normalized coverage totals', () => {
    assert.equal(parseNonNegativeInt('42', 'count'), 42);
    assert.throws(() => parseNonNegativeInt('-1', 'count'), /Invalid non-negative integer/);
    assert.equal(parseXmlAttr('type="LINE" covered="9"', 'type'), 'LINE');

    const report = buildCoverageReport('lcov', [
      {
        file: 'a.go',
        linesHit: 9,
        linesTotal: 10,
        branchesHit: 3,
        branchesTotal: 4,
      },
    ]);
    assert.equal(report.totals.linesPct, 90);
    assert.equal(report.totals.branchesPct, 75);
    assert.equal(report.totals.funcsPct, 100);
  });
});
