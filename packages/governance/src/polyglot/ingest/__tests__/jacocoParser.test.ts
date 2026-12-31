import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseJacocoXml } from '../jacocoParser.ts';

describe('jacocoParser', () => {
  it('parses JaCoCo XML reports for Java/JVM services and fails closed on invalid XML', () => {
    const jacoco = `<?xml version="1.0" encoding="UTF-8"?>
<report name="billing-service">
  <package name="com/example/billing">
    <sourcefile name="InvoiceService.java">
      <counter type="LINE" missed="5" covered="45"/>
      <counter type="BRANCH" missed="2" covered="18"/>
      <counter type="METHOD" missed="1" covered="9"/>
    </sourcefile>
  </package>
  <counter type="LINE" missed="5" covered="45"/>
  <counter type="BRANCH" missed="2" covered="18"/>
  <counter type="METHOD" missed="1" covered="9"/>
</report>`;

    const report = parseJacocoXml(jacoco);
    assert.equal(report.format, 'jacoco');
    assert.equal(report.files.length, 1);
    assert.equal(report.files[0]?.file, 'com/example/billing/InvoiceService.java');
    assert.equal(report.totals.linesPct, 90);
    assert.equal(report.totals.branchesPct, 90);
    assert.equal(report.totals.funcsPct, 90);

    assert.throws(() => parseJacocoXml('<notjacoco/>'), /missing <report>/);
  });
});
