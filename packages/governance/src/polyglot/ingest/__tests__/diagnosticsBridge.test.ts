import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { diagnosticsToRfcScoreFindings, POLYGLOT_DIAGNOSTIC_SEVERITY } from '../diagnosticsBridge.ts';

describe('diagnosticsBridge', () => {
  it('maps normalized diagnostics to RfcScoreFinding tiers and penalties', () => {
    const findings = diagnosticsToRfcScoreFindings([
      {
        tool: 'go-vet',
        ruleId: 'printf',
        severity: POLYGLOT_DIAGNOSTIC_SEVERITY.ERROR,
        file: 'main.go',
        line: 12,
        message: 'wrong verb',
      },
      {
        tool: 'spotbugs',
        ruleId: 'NP_NULL',
        severity: POLYGLOT_DIAGNOSTIC_SEVERITY.WARNING,
        file: 'App.java',
        line: 8,
        message: 'possible null',
      },
      {
        tool: 'roslyn',
        ruleId: 'IDE0005',
        severity: POLYGLOT_DIAGNOSTIC_SEVERITY.NOTE,
        file: 'Program.cs',
        line: 1,
        message: 'unused using',
      },
    ]);

    assert.equal(findings.length, 3);
    assert.equal(findings[0]?.tier, 'MUST');
    assert.equal(findings[0]?.blocking, true);
    assert.equal(findings[0]?.penalty, 10);
    assert.equal(findings[1]?.tier, 'SHOULD');
    assert.equal(findings[1]?.blocking, false);
    assert.equal(findings[1]?.penalty, 4);
    assert.equal(findings[2]?.tier, 'MAY');
    assert.equal(findings[2]?.penalty, 0);
  });
});
