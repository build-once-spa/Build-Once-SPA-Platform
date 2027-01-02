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
  it('registers all 9 classes in LITERAL_CLASS_REGISTRY with unique precedences', () => {
    const precedences = new Set(LITERAL_CENSUS_CLASSES.map((c) => LITERAL_CLASS_REGISTRY[c].precedence));
    assert.equal(LITERAL_CENSUS_CLASSES.length, 9);
    assert.equal(precedences.size, 9);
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

  it('gives LANGUAGE_PRIMITIVE precedence over MAGIC_NUMERIC_CONFIG for 0, 1, and 2', () => {
    const res = classifySource('const a = 0; const b = 1; const c = 2; const d = 42;');
    assert.equal(res.classCounts[LITERAL_CENSUS_CLASS.LANGUAGE_PRIMITIVE], 3);
    assert.equal(res.classCounts[LITERAL_CENSUS_CLASS.MAGIC_NUMERIC_CONFIG], 1);
    assert.equal(sumClassCounts(res.classCounts), 4);
  });

  it('classifies §6.10 & §6.7.8 primitives and built-in HTML/DOM tokens under LANGUAGE_PRIMITIVE', () => {
    const res = classifySource(`
      const parts = text.split('/');
      const raw = fs.readFileSync(p, 'utf8');
      const raw2 = fs.readFileSync(p, 'utf-8');
      const joined = items.join(', ');
      el.setAttribute('aria-expanded', 'true');
      el.setAttribute('aria-hidden', 'false');
      const el = document.createElement('div');
      const sp = document.createElement('span');
      el.setAttribute('hidden', '');
      el.addEventListener('click', onClick);
      el.addEventListener('change', onChange);
    `);

    for (const val of [
      '/',
      'utf8',
      'utf-8',
      ', ',
      'true',
      'false',
      'div',
      'span',
      'hidden',
      'click',
      'change',
    ]) {
      const rec = res.records.find((r) => r.value === val);
      assert.equal(rec?.literalClass, LITERAL_CENSUS_CLASS.LANGUAGE_PRIMITIVE, `Expected ${val} to be LANGUAGE_PRIMITIVE`);
    }
    assert.equal(sumClassCounts(res.classCounts), res.totalLiterals);
  });

  it('classifies numeric HTTP status codes 200..599 in HTTP contexts under PROTOCOL_TRANSPORT', () => {
    const res = classifySource(`
      const a = { statusCode: 400 };
      const b = res.status(404);
      const c = reply.code(422);
      const d = new DomainError('bad', 409);
      const e = response.status >= 503;
      const f = sendError(res, 500);
      const g = 206;
    `);

    const byValue = new Map(res.records.map((r) => [r.value, r.literalClass]));
    for (const code of [
      '400',
      '404',
      '422',
      '409',
      '503',
      '500',
    ]) {
      assert.equal(byValue.get(code), LITERAL_CENSUS_CLASS.PROTOCOL_TRANSPORT, `Expected ${code} to be PROTOCOL_TRANSPORT`);
    }
    assert.equal(byValue.get('206'), LITERAL_CENSUS_CLASS.MAGIC_NUMERIC_CONFIG);
    assert.equal(sumClassCounts(res.classCounts), res.totalLiterals);
  });

  it('classifies declarative *.config.ts and frozen editorial catalogs as STRUCTURAL_OR_SSOT', () => {
    const cfgSf = ts.createSourceFile(
      'app.config.ts',
      `export default defineConfig({ title: 'Portal', retries: 5 });`,
      ts.ScriptTarget.Latest,
      true,
    );
    const cfgRes = collectFileLiterals(ts, cfgSf, 'app.config.ts');
    assert.equal(cfgRes.classCounts[LITERAL_CENSUS_CLASS.STRUCTURAL_OR_SSOT], 2);
    assert.equal(sumClassCounts(cfgRes.classCounts), cfgRes.totalLiterals);

    const catRes = classifySource(`
      export const catalog = Object.freeze([{ label: 'Home', order: 10 }]);
      export const labels = ['Alpha', 'Beta'] as const;
    `);
    assert.equal(catRes.classCounts[LITERAL_CENSUS_CLASS.STRUCTURAL_OR_SSOT], 4);
    assert.equal(sumClassCounts(catRes.classCounts), catRes.totalLiterals);
  });

  it('classifies delimited file-convention markers and OS/runtime tokens as INFRA_OR_RUNTIME_LITERAL', () => {
    const res = classifySource(`
      const isTest = file.includes('.test.') || file.includes('.spec.');
      const isDts = file.endsWith('.d.ts') || file.endsWith('.ts') || file.endsWith('.mjs');
      const skip = new Set(['__tests__', '__fixtures__', '__mocks__']);
      const isWin = process.platform === 'win32';
      const isMissing = err.code === 'ENOENT';
    `);

    for (const val of [
      '.test.',
      '.spec.',
      '.d.ts',
      '.ts',
      '.mjs',
      '__tests__',
      '__fixtures__',
      '__mocks__',
      'win32',
      'ENOENT',
    ]) {
      const rec = res.records.find((r) => r.value === val);
      assert.equal(rec?.literalClass, LITERAL_CENSUS_CLASS.INFRA_OR_RUNTIME_LITERAL, `Expected ${val} to be INFRA_OR_RUNTIME_LITERAL`);
    }
    assert.equal(sumClassCounts(res.classCounts), res.totalLiterals);
  });
});
