import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { collectFileLiterals } from '../literalCensusClassifier.ts';
import { LITERAL_CENSUS_CLASS } from '../literalCensusEnums.ts';
import { clusterDelimitedStems } from '../literalCensusSignalAnalyzer.ts';

describe('literalCensusSignalAnalyzer', () => {
  it('normalizes delimited/extension stems and clusters variants sharing a stem', () => {
    const clusters = clusterDelimitedStems(
      [
        {
          literalClass: LITERAL_CENSUS_CLASS.INFRA_OR_RUNTIME_LITERAL,
          value: '.test.',
          file: 'a.ts',
          line: 1,
        },
        {
          literalClass: LITERAL_CENSUS_CLASS.INFRA_OR_RUNTIME_LITERAL,
          value: '.test.ts',
          file: 'b.ts',
          line: 2,
        },
        {
          literalClass: LITERAL_CENSUS_CLASS.INFRA_OR_RUNTIME_LITERAL,
          value: '__tests__',
          file: 'a.ts',
          line: 3,
        },
        {
          literalClass: LITERAL_CENSUS_CLASS.INFRA_OR_RUNTIME_LITERAL,
          value: '__fixtures__',
          file: 'a.ts',
          line: 4,
        },
        {
          literalClass: LITERAL_CENSUS_CLASS.INFRA_OR_RUNTIME_LITERAL,
          value: '__fixtures__',
          file: 'b.ts',
          line: 5,
        },
        {
          literalClass: LITERAL_CENSUS_CLASS.UNCLASSIFIED_RESIDUAL,
          value: 'plainWord',
          file: 'a.ts',
          line: 6,
        },
      ],
      10,
    );

    assert.equal(clusters.length, 2);
    assert.equal(clusters[0]?.stem, 'test');
    assert.deepEqual(clusters[0]?.variants, ['.test.', '.test.ts']);
    assert.equal(clusters[0]?.occurrences, 2);
    assert.equal(clusters[0]?.fileCount, 2);
    assert.equal(clusters[1]?.stem, 'fixtures');
    assert.deepEqual(clusters[1]?.variants, ['__fixtures__']);
  });

  it('detects predicate call-site hits outside UPPER_SNAKE_CASE and pure path-helper predicates', () => {
    const sf = ts.createSourceFile(
      'calls.ts',
      `
        const IGNORED_MARKER = rel.includes('.test.');
        const isTestPath = (p: string) => p.includes('.spec.');
        const hit1 = rel.includes('.test.');
        const hit2 = name.endsWith('.d.ts');
        const hit3 = hdr.startsWith('Bearer ');
        const miss = msg.includes('hello');
      `,
      ts.ScriptTarget.Latest,
      true,
    );
    const res = collectFileLiterals(ts, sf, 'calls.ts');
    assert.deepEqual(
      res.predicateFramedHits.map((h) => ({ method: h.method, literal: h.literal })),
      [
        { method: 'includes', literal: '.test.' },
        { method: 'endsWith', literal: '.d.ts' },
        { method: 'startsWith', literal: 'Bearer ' },
      ],
    );
  });
});
