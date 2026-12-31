import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseCoberturaXml } from '../coberturaParser.ts';

describe('coberturaParser', () => {
  it('parses Cobertura XML reports from pytest-cov and .NET coverlet', () => {
    const cobertura = `<?xml version="1.0" ?>
<coverage version="7.4" lines-valid="40" lines-covered="34" branches-valid="10" branches-covered="8" line-rate="0.85" branch-rate="0.80">
  <packages>
    <package name="app">
      <classes>
        <class name="service.py" filename="src/service.py">
          <lines>
            <line number="1" hits="1"/>
            <line number="2" hits="1" branch="true" condition-coverage="50% (1/2)"/>
          </lines>
        </class>
      </classes>
    </package>
  </packages>
</coverage>`;

    const report = parseCoberturaXml(cobertura);
    assert.equal(report.format, 'cobertura');
    assert.equal(report.files.length, 1);
    assert.equal(report.totals.linesPct, 85);
    assert.equal(report.totals.branchesPct, 80);

    const rateReport = parseCoberturaXml('<coverage line-rate="0.92" branch-rate="0.78"></coverage>');
    assert.equal(rateReport.totals.linesPct, 92);
    assert.equal(rateReport.totals.branchesPct, 78);

    assert.throws(() => parseCoberturaXml('<notcobertura/>'), /missing <coverage>/);
    assert.throws(() => parseCoberturaXml('<coverage version="1"></coverage>'), /missing coverage counts/);
  });
});
