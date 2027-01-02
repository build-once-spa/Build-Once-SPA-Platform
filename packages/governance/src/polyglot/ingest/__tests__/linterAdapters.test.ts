import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { parseExternalSarif } from '#polyglot/sarifIngest.ts';
import { loadNativeLinterFindings, parseRuffOutput, parseSpotBugsOutput } from '../linterAdapters.ts';

describe('linterAdapters', () => {
  it('parses ruff JSON/SARIF, SpotBugs XML/SARIF, and Roslyn/gosec SARIF 2.1.0 payloads', () => {
    const ruffJson = JSON.stringify([
      {
        code: 'F401',
        message: '`os` imported but unused',
        filename: 'src/app.py',
        location: { row: 3, column: 8 },
        url: 'https://docs.astral.sh/ruff/rules/unused-import/',
      },
    ]);
    const fromJson = parseRuffOutput(ruffJson);
    assert.equal(fromJson.length, 1);
    assert.equal(fromJson[0]?.ruleId, 'F401');

    const spotbugsXml = `<?xml version="1.0" encoding="UTF-8"?>
<BugCollection version="4.8.3">
  <BugInstance type="NP_NULL_ON_SOME_PATH" priority="1" category="CORRECTNESS">
    <LongMessage>Possible null pointer dereference</LongMessage>
    <SourceLine classname="com.acme.OrderService" sourcepath="src/main/java/com/acme/OrderService.java" start="27"/>
  </BugInstance>
</BugCollection>`;
    const fromXml = parseSpotBugsOutput(spotbugsXml);
    assert.equal(fromXml.length, 1);
    assert.equal(fromXml[0]?.line, 27);

    const roslynAndGosecSarif = {
      runs: [
        {
          tool: { driver: { name: 'Microsoft.CodeAnalysis.CSharp' } }, results: [{
            ruleId: 'CS8602',
            level: 'error',
            message: { text: 'Null ref' },
          }]
        },
        {
          tool: { driver: { name: 'gosec' } }, results: [{
            ruleId: 'G101',
            level: 'error',
            message: { text: 'Hardcoded secret' },
          }]
        },
      ],
    };
    const sarifFindings = parseExternalSarif(roslynAndGosecSarif);
    assert.equal(sarifFindings[0]?.ruleId, 'Microsoft.CodeAnalysis.CSharp:CS8602');
    assert.equal(sarifFindings[1]?.ruleId, 'gosec:G101');

    assert.throws(() => parseRuffOutput('{'), /Malformed ruff/);
    assert.throws(() => parseSpotBugsOutput('<OtherXml/>'), /missing <BugCollection>/);
  });

  it('loads native linter files from disk and fails closed when missing', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-linter-ingest-'));
    try {
      fs.writeFileSync(path.join(dir, 'ruff.json'), JSON.stringify([
        {
          code: 'B006',
          message: 'Mutable default argument',
          filename: 'api.py',
          location: { row: 5, column: 1 },
        },
      ]));
      const findings = loadNativeLinterFindings(dir, [{ linter: 'ruff', filePath: 'ruff.json' }]);
      assert.equal(findings.length, 1);
      assert.equal(findings[0]?.ruleId, 'ruff:B006');

      assert.throws(() => loadNativeLinterFindings(dir, [{ linter: 'go-vet', filePath: 'missing.json' }]), /not found/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
