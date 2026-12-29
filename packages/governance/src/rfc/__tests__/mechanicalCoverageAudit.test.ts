import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { auditMechanicalRuleCoverage, formatMechanicalCoverageReport } from '../mechanicalCoverageAudit.ts';
import type { RfcManifest } from '../types/score.ts';

const buildManifest = (rules: RfcManifest['rules']): RfcManifest => ({
  schemaVersion: '1.0',
  version: 'v2.61',
  name: 'engineering-rfcs',
  defaultThresholds: { failUnder: 85, warnUnder: 95, failOnMust: true },
  rules,
});

describe('auditMechanicalRuleCoverage', () => {
  it('passes when all mechanical/ast rules have registered checks', () => {
    const manifest = buildManifest([
      {
        id: 'RFC-001-NO-ANY',
        rfc: 'RFC-001',
        section: '5.1',
        title: 'Disallow explicit any',
        docUrl: 'https://example.invalid/1',
        tier: 'MUST',
        weight: 10,
        appliesTo: ['**/*.ts'],
        engine: 'ast',
        astRule: 'no-any',
        why: 'Type safety',
        fixSuggestion: 'Avoid any',
      },
      {
        id: 'RFC-004-SEMANTIC',
        rfc: 'RFC-004',
        section: '3.1',
        title: 'Semantic rule',
        docUrl: 'https://example.invalid/2',
        tier: 'SHOULD',
        weight: 2,
        appliesTo: ['**/*.md'],
        engine: 'semantic',
        why: 'Clarity',
        fixSuggestion: 'Be clear',
      },
    ]);

    const report = auditMechanicalRuleCoverage(manifest);
    assert.equal(report.ok, true);
    assert.equal(report.mechanicalTotal, 1);
    assert.equal(report.semanticTotal, 1);
    assert.equal(report.coverageRatio, 1);
    assert.ok(formatMechanicalCoverageReport(report).includes('1/1 mechanical covered'));
  });

  it('flags unregistered astRule entries', () => {
    const manifest = buildManifest([
      {
        id: 'RFC-001-UNKNOWN-AST',
        rfc: 'RFC-001',
        section: '9.9',
        title: 'Missing AST check',
        docUrl: 'https://example.invalid/3',
        tier: 'MUST',
        weight: 5,
        appliesTo: ['**/*.ts'],
        engine: 'ast',
        astRule: 'non-existent-ast-check',
        why: 'Test',
        fixSuggestion: 'Register check',
      },
    ]);

    const report = auditMechanicalRuleCoverage(manifest);
    assert.equal(report.ok, false);
    assert.equal(report.uncoveredRules.length, 1);
    assert.equal(report.uncoveredRules[0]?.astRule, 'non-existent-ast-check');
    assert.ok(formatMechanicalCoverageReport(report).includes('UNCOVERED RFC-001-UNKNOWN-AST'));
  });
});
