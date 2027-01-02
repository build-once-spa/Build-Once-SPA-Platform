import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { ContextFinding, ContextRuleRecord, ContextSources } from '#context/types.ts';
import {
  checkRuleAliases,
  checkRuleAnchors,
  errorFinding,
  mergeRegistrySource,
} from '../contextRuleChecks.ts';

describe('contextRuleChecks', () => {
  it('detects alias collisions, missing anchors, and malformed/duplicate registry sources', () => {
    const findings: ContextFinding[] = [];
    const rule: ContextRuleRecord = {
      id: 'R-1', scope: 'global', tier: 'MUST', title: 'Rule 1',
      cues: ['ALWAYS'], module: 'mod-a', anchor: 'a-1', aliases: ['R-1', 'ALIAS-1'],
    };
    const rule2: ContextRuleRecord = {
      ...rule,
      id: 'R-2',
      aliases: ['ALIAS-1'],
      anchor: 'missing',
    };

    checkRuleAliases([rule, rule2], 'reg.json', findings);
    assert.equal(findings.filter((f) => f.code === 'rule-duplicate-alias').length, 2);

    const sources: ContextSources = {
      core: 'c',
      modules: [{ name: 'mod-a', description: 'd', body: '<!-- rule:a-1 -->\ntext' }],
      environment: [],
    };
    checkRuleAnchors([rule, rule2], sources, 'reg.json', findings);
    assert.equal(findings.filter((f) => f.code === 'rule-anchor-missing').length, 1);

    const map = new Map<string, ContextRuleRecord>();
    mergeRegistrySource({ path: 'missing.json', missing: true }, map, findings, false);
    mergeRegistrySource({ path: 'bad.json', raw: '{' }, map, findings, false);
    const meta = mergeRegistrySource({ path: 'ok.json', raw: JSON.stringify({ version: '1.2', rules: [rule] }) }, map, findings, false);
    assert.equal(meta.version, '1.2');
    assert.equal(map.size, 1);
    assert.equal(errorFinding('rule-invalid-field', 'p', 'm').severity, 'error');
  });
});
