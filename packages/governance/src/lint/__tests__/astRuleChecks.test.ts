import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { collectCoreAstViolations } from '../astRuleChecks.ts';

function runAst(code: string, overrides: Partial<Parameters<typeof collectCoreAstViolations>[0]> = {}): string[] {
  const sf = ts.createSourceFile('src/sample.ts', code, ts.ScriptTarget.Latest, true);
  return collectCoreAstViolations({
    ts,
    sf,
    text: code,
    relPath: 'src/sample.ts',
    inPlatform: false,
    inSelectors: false,
    inControllers: false,
    isTest: false,
    allowCast: false,
    forbiddenImports: ['react'],
    ...overrides,
  });
}

describe('collectCoreAstViolations', () => {
  it('flags any, ts suppressions, double-casts, forbidden imports, leaks, store.getState, empty catch, controller env, and stubs', () => {
    const bad = [
      `// ${'@'}ts-ignore`,
      '// TODO: implement this',
      "import React from 'react';",
      'export const x: any = (1 as unknown as string);',
      'const ua = navigator.userAgent;',
      'const tv = window.tizen;',
      'const st = myStore.getState();',
      'try { x(); } catch {}',
      "throw new Error('Not implemented yet');",
    ].join('\n');

    const hits = runAst(bad);
    assert.ok(hits.some((h) => h.includes('ts suppression')));
    assert.ok(hits.some((h) => h.includes('placeholder stub')));
    assert.ok(hits.some((h) => h.includes('forbidden framework import')));
    assert.ok(hits.some((h) => h.includes('explicit any')));
    assert.ok(hits.some((h) => h.includes('double cast')));
    assert.ok(hits.some((h) => h.includes('navigator.userAgent')));
    assert.ok(hits.some((h) => h.includes('window.tizen')));
    assert.ok(hits.some((h) => h.includes('store.getState()')));
    assert.ok(hits.some((h) => h.includes('silent empty catch')));
    assert.ok(hits.some((h) => h.includes('Not-implemented')));

    const ctrlHits = runAst('export const k = process.env.PORT;', { inControllers: true });
    assert.ok(ctrlHits.some((h) => h.includes('process.env access inside controllers/')));
  });

  it('allows platform/selector/test exemptions and commented catches', () => {
    const ok = [
      'export const ua = navigator.userAgent;',
      'export const s = myStore.getState();',
      'try { ua.trim(); } catch { /* intentional */ }',
    ].join('\n');
    assert.deepEqual(runAst(ok, { inPlatform: true, inSelectors: true }), []);
  });
});
