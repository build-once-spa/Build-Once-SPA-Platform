import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { collectFileLiterals, sumClassCounts } from '../literalCensusClassifier.ts';
import { LITERAL_CENSUS_CLASS, LITERAL_CENSUS_CLASSES, LITERAL_CLASS_REGISTRY } from '../literalCensusEnums.ts';

const classifySource = (code: string) => {
  const sf = ts.createSourceFile('sample.ts', code, ts.ScriptTarget.Latest, true);
  return collectFileLiterals(ts, sf, 'sample.ts');
};

describe('literalCensusClassifier', () => {
  it('registers all 8 classes in LITERAL_CLASS_REGISTRY with unique precedences', () => {
    const precedences = new Set(LITERAL_CENSUS_CLASSES.map((c) => LITERAL_CLASS_REGISTRY[c].precedence));
    assert.equal(LITERAL_CENSUS_CLASSES.length, 8);
    assert.equal(precedences.size, 8);
  });

  it('classifies every literal class according to precedence with 100% accounting', () => {
    const res = classifySource(`
      import { foo } from './bar.ts';
      type Mode = 'fast' | 'slow';
      const MAX_RETRIES = 3;
      const EMPTY = '';
      const isStr = typeof x === 'string';
      const method = 'POST';
      const btn = document.querySelector('.btn-primary');
      const isMatch = status === 'pending';
      const timeoutMs = 5000;
      console.error('Failed to process request payload');
      const misc = 'hello';
      const templated = \`hello \${misc}\`;
    `);

    const byValue = new Map(res.records.map((r) => [r.value, r.literalClass]));
    assert.equal(byValue.get('./bar.ts'), LITERAL_CENSUS_CLASS.STRUCTURAL_OR_SSOT);
    assert.equal(byValue.get('fast'), LITERAL_CENSUS_CLASS.STRUCTURAL_OR_SSOT);
    assert.equal(byValue.get('3'), LITERAL_CENSUS_CLASS.STRUCTURAL_OR_SSOT);
    assert.equal(byValue.get(''), LITERAL_CENSUS_CLASS.STRUCTURAL_OR_SSOT);
    assert.equal(byValue.get('string'), LITERAL_CENSUS_CLASS.LANGUAGE_PRIMITIVE);
    assert.equal(byValue.get('POST'), LITERAL_CENSUS_CLASS.PROTOCOL_TRANSPORT);
    assert.equal(byValue.get('.btn-primary'), LITERAL_CENSUS_CLASS.UI_DOM_INTERACTION);
    assert.equal(byValue.get('pending'), LITERAL_CENSUS_CLASS.UNTYPED_DISCRIMINANT_OR_KEY);
    assert.equal(byValue.get('5000'), LITERAL_CENSUS_CLASS.MAGIC_NUMERIC_CONFIG);
    assert.equal(byValue.get('Failed to process request payload'), LITERAL_CENSUS_CLASS.DIAGNOSTIC_LOG_MESSAGE);
    assert.equal(byValue.get('hello'), LITERAL_CENSUS_CLASS.UNCLASSIFIED_RESIDUAL);

    assert.equal(res.templateExpressionCount, 1);
    assert.equal(sumClassCounts(res.classCounts), res.totalLiterals);
  });

  it('gives LANGUAGE_PRIMITIVE precedence over MAGIC_NUMERIC_CONFIG for 0 and 1', () => {
    const res = classifySource('const a = 0; const b = 1; const c = 42;');
    assert.equal(res.classCounts[LITERAL_CENSUS_CLASS.LANGUAGE_PRIMITIVE], 2);
    assert.equal(res.classCounts[LITERAL_CENSUS_CLASS.MAGIC_NUMERIC_CONFIG], 1);
    assert.equal(sumClassCounts(res.classCounts), 3);
  });
});
