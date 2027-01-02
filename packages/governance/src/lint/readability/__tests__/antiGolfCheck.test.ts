import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import { checkAntiGolf } from '../antiGolfCheck.ts';

describe('antiGolfCheck', () => {
  it('flags MULTI_STMT_LINE, THROWAWAY_TUPLE_DESTRUCTURE, CRAMPED_BLOCK_OR_LITERAL, and DEAD_VOID_OR_TRUTHY_FALLBACK', () => {
    const text = [
      '/** Inline doc */ export const a = 1; const b = 2;',
      'const [x, y] = [1, 2];',
      'const fn = () => { const p = 1; return p; };',
      'const obj = { alpha: 1, beta: 2, gamma: 3, delta: 4 };',
      'const arr = [1, 2, 3, 4, 5, 6];',
      `import { firstSpecifier, secondSpecifier, thirdSpecifier, fourthSpecifier, fifthSpecifier } from './very/long/module/path.ts';`,
      'try { fn(); } catch { void x; }',
      "const LABEL = 'hello' as const;",
      "const out = LABEL || 'fallback';",
      'void out;',
    ].join('\n');

    const sf = ts.createSourceFile('bad.ts', text, ts.ScriptTarget.Latest, true);
    const hits = checkAntiGolf(ts, sf, text, 'src/bad.ts', { mode: 'error', maxLineLength: 140 });

    assert.ok(hits.some((h) => h.includes('[MULTI_STMT_LINE]')));
    assert.ok(hits.some((h) => h.includes('[THROWAWAY_TUPLE_DESTRUCTURE]')));
    assert.ok(hits.filter((h) => h.includes('[CRAMPED_BLOCK_OR_LITERAL]')).length >= 4);
    assert.ok(hits.some((h) => h.includes('[DEAD_VOID_OR_TRUTHY_FALLBACK]')));
    assert.ok(hits.every((h) => h.includes('RFC-001-LOSSLESS-MODULAR-DECOMPOSITION')));
  });

  it('exempts swap assignments, tiny inline literals, URLs, comments, and single string literals from false positives', () => {
    const longUrl = `const url = 'https://example.com/${'a'.repeat(130)}';`;
    const longComment = `// ${'c'.repeat(150)}`;
    const longSingleStr = `const msg = '${'m'.repeat(145)}';`;
    const text = [
      'let first = 1;',
      'let second = 2;',
      '[first, second] = [second, first];',
      'const tinyObj = { ok: true, id: 1 };',
      "const tinyArr = ['a', 'b', 'c'];",
      longUrl,
      longComment,
      longSingleStr,
    ].join('\n');

    const sf = ts.createSourceFile('good.ts', text, ts.ScriptTarget.Latest, true);
    const hits = checkAntiGolf(ts, sf, text, 'src/good.ts', { mode: 'error', maxLineLength: 140 });
    assert.deepEqual(hits, []);
  });

  it('flags MAX_LINE_LENGTH for long non-exempt code lines and respects mode off', () => {
    const text = `export const sum = (${Array.from({ length: 16 }, (_, i) => `param${i}: number`).join(', ')}) => 0;`;
    const sf = ts.createSourceFile('long.ts', text, ts.ScriptTarget.Latest, true);

    const hits = checkAntiGolf(ts, sf, text, 'src/long.ts', { mode: 'warn', maxLineLength: 140 });
    assert.ok(hits.some((h) => h.includes('[MAX_LINE_LENGTH]')));

    const offHits = checkAntiGolf(ts, sf, text, 'src/long.ts', { mode: 'off', maxLineLength: 140 });
    assert.deepEqual(offHits, []);

    const noMaxLenHits = checkAntiGolf(ts, sf, text, 'src/long.ts', { mode: 'error', maxLineLength: 0 });
    assert.deepEqual(noMaxLenHits, []);
  });

  it('does not misclassify `/**` inside template or regex literals as inline JSDoc comments', () => {
    const text = [
      'export const buildGlob = (sub: string) => ({',
      '  destination: `/${sub}/**`,',
      "  ignore: ['firebase.json', '**/.*', '**/node_modules/**'],",
      '  re: /\\/\\*\\*not-jsdoc\\*\\//,',
      '});',
    ].join('\n');

    const sf = ts.createSourceFile('glob.ts', text, ts.ScriptTarget.Latest, true);
    const hits = checkAntiGolf(ts, sf, text, 'src/glob.ts', { mode: 'error', maxLineLength: 140 });
    assert.deepEqual(hits, []);
  });
});
