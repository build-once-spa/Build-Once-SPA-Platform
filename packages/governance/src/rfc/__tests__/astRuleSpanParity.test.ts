import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { auditMechanicalRuleCoverage } from '../mechanicalCoverageAudit.ts';
import { REGISTERED_AST_RULE_KEYS } from '../rfcRuleMatcher.ts';
import type { RfcManifest, RfcRuleSpec } from '../types/score.ts';

const makeAstRule = (id: string, astRule: string): RfcRuleSpec => ({
  id,
  rfc: 'RFC-001',
  section: '§9',
  title: id,
  docUrl: 'https://example.invalid/rfc-001',
  tier: 'MUST',
  weight: 5,
  appliesTo: ['**/*.ts'],
  engine: 'ast',
  astRule,
  why: 'Prevent uncoupled registries and silent fallbacks.',
  fixSuggestion: 'Use CoupledSpan<TKey, TA, TB> and assertSpanCoverage.',
});

describe('rfc-manifest astRule <-> REGISTERED_AST_RULE_KEYS span parity', () => {
  it('fails closed on unregistered astRule IDs and passes when all are registered', () => {
    const baseManifest: RfcManifest = {
      schemaVersion: '1.0',
      version: 'test-1.0',
      name: 'test-manifest',
      defaultThresholds: { failUnder: 85, warnUnder: 95, failOnMust: true },
      rules: [makeAstRule('RFC-001-TOTAL-COUPLED-REGISTRIES', 'total-coupled-registries')],
    };

    const passing = auditMechanicalRuleCoverage(baseManifest, REGISTERED_AST_RULE_KEYS);
    assert.equal(passing.ok, true);
    assert.equal(passing.uncoveredRules.length, 0);

    const failingManifest: RfcManifest = {
      ...baseManifest,
      rules: [
        ...baseManifest.rules,
        makeAstRule('RFC-001-UNIMPLEMENTED-RULE', 'nonexistent-ast-rule-id'),
      ],
    };

    const failing = auditMechanicalRuleCoverage(failingManifest, REGISTERED_AST_RULE_KEYS);
    assert.equal(failing.ok, false);
    assert.equal(failing.uncoveredRules.length, 1);
    assert.equal(failing.uncoveredRules[0]?.astRule, 'nonexistent-ast-rule-id');
  });

  it('covers all active astRule IDs in sibling engineering-rfcs/rules/rfc-manifest.json when present', () => {
    const siblingManifestPath = path.resolve(
      process.cwd(),
      '..',
      'engineering-rfcs',
      'rules',
      'rfc-manifest.json',
    );
    if (!fs.existsSync(siblingManifestPath)) return;

    const raw = JSON.parse(fs.readFileSync(siblingManifestPath, 'utf8')) as RfcManifest;
    const astOnlyManifest: RfcManifest = {
      ...raw,
      rules: raw.rules.filter((r) => r.engine === 'ast' && r.lifecycle !== 'deprecated'),
    };
    const report = auditMechanicalRuleCoverage(astOnlyManifest, REGISTERED_AST_RULE_KEYS);
    assert.equal(
      report.ok,
      true,
      `Uncovered astRule(s) in sibling rfc-manifest.json: ${report.uncoveredRules.map((u) => `${u.id}:${u.astRule}`).join(', ')}`,
    );
  });
});
