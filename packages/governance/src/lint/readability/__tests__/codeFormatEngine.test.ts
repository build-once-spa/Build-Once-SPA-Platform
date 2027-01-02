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
});
