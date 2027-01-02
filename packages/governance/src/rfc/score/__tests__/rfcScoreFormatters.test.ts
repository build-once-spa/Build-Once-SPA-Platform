import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { RfcRuleSpec, RfcScoreReport } from '#rfc/types/score.ts';
import { evaluateNonAstRuleOnFile } from '#rfc/rfcRuleEvaluator.ts';
import { formatRfcScoreMarkdown, formatRfcScoreSarif, RFC_SCORE_COMMENT_MARKER } from '../rfcScoreFormatters.ts';

describe('rfcScoreFormatters', () => {
  const sampleReport: RfcScoreReport = {
    ok: false,
    status: 'fail',
    score: 85,
    failUnder: 85,
    warnUnder: 95,
    warnOnly: false,
    manifestVersion: 'v2.48',
    manifestSource: 'local',
    manifestSourceMode: 'local',
    filesEvaluated: 1,
    mechanicalRulesTotal: 1,
    semanticRulesTotal: 0,
    mustFindings: 1,
    shouldFindings: 0,
    advisoryFindings: 0,
    breakdown: [{
      rfc: 'RFC-001',
      rulesEvaluated: 1,
      mustFindings: 1,
      shouldFindings: 0,
      penalty: 15,
    }],
    findings: [{
      ruleId: 'RFC-001-TS-NO-ANY',
      rfc: 'RFC-001',
      section: '§10.4',
      tier: 'MUST',
      engine: 'ast',
      blocking: true,
      file: 'src/a.ts',
      line: 3,
      message: 'explicit any',
      why: 'Safety',
      fixSuggestion: 'Use unknown',
      docUrl: 'https://example.test/doc',
      penalty: 15,
      examplesRef: 'examples/rfc-001.md#rfc-001-ts-no-any',
    }],
  };

  it('formats Markdown scorecard and valid SARIF 2.1.0 JSON with examplesRef', () => {
    const md = formatRfcScoreMarkdown(sampleReport);
    assert.ok(md.startsWith(RFC_SCORE_COMMENT_MARKER));
    assert.match(md, /\*\*85\/100\*\* \(FAIL\)/);
    assert.match(md, /RFC-001-TS-NO-ANY/);
    assert.match(md, /- \*\*Suggested fix:\*\* Use unknown\n  - \*\*Examples:\*\* `examples\/rfc-001\.md#rfc-001-ts-no-any`/);

    const sarif = JSON.parse(formatRfcScoreSarif(sampleReport)) as {
      version: string;
      runs: Array<{ results: Array<{ level: string; message: { text: string } }> }>;
    };
    assert.equal(sarif.version, '2.1.0');
    assert.equal(sarif.runs[0]?.results[0]?.level, 'error');
    assert.match(sarif.runs[0]?.results[0]?.message.text ?? '', /Fix: Use unknown Examples: examples\/rfc-001\.md#rfc-001-ts-no-any/);
  });

  it('propagates examplesRef from RfcRuleSpec in evaluateNonAstRuleOnFile', () => {
    const rule: RfcRuleSpec = {
      id: 'RFC-001-MODULARITY-CEILING',
      rfc: 'RFC-001',
      section: '§2.1',
      title: 'Modularity Ceiling',
      docUrl: 'https://example.test/doc',
      tier: 'MUST',
      weight: 15,
      appliesTo: ['**/*.ts'],
      engine: 'file-metric',
      metric: 'max-loc',
      threshold: 2,
      why: 'Keep modules small',
      fixSuggestion: 'Split module',
      examplesRef: 'examples/rfc-001.md#rfc-001-modularity-ceiling',
    };
    const findings = evaluateNonAstRuleOnFile(rule, 'src/a.ts', 'a\nb\nc\n', false);
    assert.equal(findings.length, 1);
    assert.equal(findings[0]?.examplesRef, 'examples/rfc-001.md#rfc-001-modularity-ceiling');
  });
});
