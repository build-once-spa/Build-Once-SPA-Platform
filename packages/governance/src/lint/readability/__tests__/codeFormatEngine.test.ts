import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import { formatTypeScriptSource } from '../codeFormatEngine.ts';
import { checkAntiGolf } from '../antiGolfCheck.ts';

describe('codeFormatEngine', () => {
  it('expands inline JSDoc, multi-statement lines, single-line try/catch, and throwaway tuple destructures', () => {
    const input = [
      '/** Inline doc */ export const a = 1; const b = 2;',
      'const [left, right] = [10, 20];',
      'try { console.log(left); } catch (err) { console.error(err, right); }',
    ].join('\n');

    const formatted = formatTypeScriptSource(ts, 'sample.ts', input);
    const sf = ts.createSourceFile('sample.ts', formatted, ts.ScriptTarget.Latest, true);
    const hits = checkAntiGolf(ts, sf, formatted, 'sample.ts', { mode: 'error', maxLineLength: 140 });

    assert.deepEqual(hits, []);
    assert.ok(formatted.includes('const left = 10;'));
    assert.ok(formatted.includes('const right = 20;'));
    assert.ok(formatted.includes('try {\n'));
    assert.ok(formatted.includes('} catch (err) {\n'));
  });

  it('expands cramped objects, arrays, and named imports, preserves tiny literals, and is idempotent', () => {
    const input = [
      "import { alphaBeta, gammaDelta, epsilonZeta, etaTheta } from './some/deeply/nested/module/path/for/testing.ts';",
      'const tiny = { ok: true, id: alphaBeta };',
      'const smallArr = [1, 2, 3];',
      'const bigObj = { alpha: 1, beta: 2, gamma: 3, delta: 4 };',
      'const bigArr = [1, 2, 3, 4, 5, 6];',
    ].join('\n');

    const firstPass = formatTypeScriptSource(ts, 'literals.ts', input);
    const secondPass = formatTypeScriptSource(ts, 'literals.ts', firstPass);
    assert.equal(secondPass, firstPass);

    const sf = ts.createSourceFile('literals.ts', firstPass, ts.ScriptTarget.Latest, true);
    const hits = checkAntiGolf(ts, sf, firstPass, 'literals.ts', { mode: 'error', maxLineLength: 140 });
    assert.deepEqual(hits, []);
    assert.ok(firstPass.includes('const tiny = { ok: true, id: alphaBeta };'));
    assert.ok(firstPass.includes('const smallArr = [1, 2, 3];'));
    assert.ok(firstPass.includes('alpha: 1,\n'));
    assert.ok(firstPass.includes('1,\n'));
  });

  it('keeps template literals with `/**` and regex literals intact without corrupting strings', () => {
    const input = [
      'export const buildConfig = (sub: string) => ({',
      '  destination: `/${sub}/**`,',
      "  ignore: ['firebase.json', '**/.*', '**/node_modules/**'],",
      '  pattern: /\\/\\*\\*inline\\*\\//,',
      '});',
    ].join('\n');

    const formatted = formatTypeScriptSource(ts, 'firebaseJsonBuilder.ts', input);
    assert.equal(formatTypeScriptSource(ts, 'firebaseJsonBuilder.ts', formatted), formatted);
    assert.ok(formatted.includes('destination: `/${sub}/**`,'));
    assert.ok(formatted.includes("ignore: ['firebase.json', '**/.*', '**/node_modules/**'],"));
    assert.ok(formatted.includes('pattern: /\\/\\*\\*inline\\*\\//,'));
  });

  it('preserves plain tuple type annotations on throwaway splits and skips non-plain tuple types', () => {
    const input = [
      'const [out, lines]: [Record<string, unknown>, string[]] = [{}, []];',
      'const [namedA, namedB]: [first: number, second: number] = [1, 2];',
    ].join('\n');

    const formatted = formatTypeScriptSource(ts, 'frontmatter.ts', input);
    assert.ok(formatted.includes('const out: Record<string, unknown> = {};'));
    assert.ok(formatted.includes('const lines: string[] = [];'));
    assert.ok(formatted.includes('const [namedA, namedB]: [first: number, second: number] = [1, 2];'));
  });

  it('splits large throwaway tuples (>= 6 elements) and reaches a fixed point', () => {
    const input = 'const [a, b, c, d, e, f] = [1, 2, 3, 4, 5, 6];\n';
    const first = formatTypeScriptSource(ts, 'largeTuple.ts', input);
    const second = formatTypeScriptSource(ts, 'largeTuple.ts', first);
    assert.equal(second, first);
    assert.ok(first.includes('const a = 1;'));
    assert.ok(first.includes('const f = 6;'));
    const sf = ts.createSourceFile('largeTuple.ts', first, ts.ScriptTarget.Latest, true);
    assert.deepEqual(checkAntiGolf(ts, sf, first, 'largeTuple.ts', { mode: 'error', maxLineLength: 140 }), []);
  });
});
