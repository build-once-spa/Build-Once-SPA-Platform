import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { escapeGlobLiteral, escapeRegExp, globToRegExp } from '../escapePatterns.ts';

describe('@build-once-spa/contracts regex helpers', () => {
  it('escapeRegExp escapes all regex metacharacters for literal matching', () => {
    const raw = 'a.b*c+d?e^f$g{1}(h)|[i]\\j';
    const re = new RegExp(`^${escapeRegExp(raw)}$`);
    assert.equal(re.test(raw), true);
    assert.equal(re.test('axbxcxdxexfxg{1}(h)|[i]\\j'), false);
  });

  it('escapeGlobLiteral escapes regex metacharacters while preserving * and ?', () => {
    assert.equal(escapeGlobLiteral('src/*.test.ts?'), 'src/*\\.test\\.ts?');
    assert.equal(escapeGlobLiteral('a+b(c)[d]{e}^$'), 'a\\+b\\(c\\)\\[d\\]\\{e\\}\\^\\$');
  });

  it('globToRegExp matches **, *, and ? without slash bleed', () => {
    const re = globToRegExp('./packages/**/src/*.ts');
    assert.equal(re.test('packages/agentic/src/index.ts'), true);
    assert.equal(re.test('packages/agentic/src/nested/index.ts'), false);

    const qRe = globToRegExp('src/file-?.ts');
    assert.equal(qRe.test('src/file-a.ts'), true);
    assert.equal(qRe.test('src/file-ab.ts'), false);
  });
});
