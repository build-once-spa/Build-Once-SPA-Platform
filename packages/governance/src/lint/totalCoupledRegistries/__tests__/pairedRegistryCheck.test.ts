import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { checkUncoupledPairedRegistries } from '../pairedRegistryCheck.ts';

describe('checkUncoupledPairedRegistries', () => {
  it('allows generic <TKey> coupled signatures and assertSpanCoverage calls', () => {
    const code = `
      export function mountApp<TKey extends string>(
        routes: Record<TKey, string>,
        viewRegistry: Record<TKey, () => void>,
      ) { return { routes, viewRegistry }; }
      export const mountGuarded = (routes: Record<string, unknown>, viewRegistry: Record<string, unknown>) => {
        assertSpanCoverage('routes', routes, viewRegistry);
        return { routes, viewRegistry };
      };
    `;
    const sf = ts.createSourceFile('ok.ts', code, ts.ScriptTarget.Latest, true);
    assert.deepEqual(checkUncoupledPairedRegistries(ts, sf, 'ok.ts'), []);
  });

  it('flags uncoupled paired-registry composition signatures', () => {
    const code = `
      export function createRouter(routes: Record<string, unknown>, viewRegistry: Record<string, unknown>) {
        return { routes, viewRegistry };
      }
    `;
    const sf = ts.createSourceFile('bad.ts', code, ts.ScriptTarget.Latest, true);
    const hits = checkUncoupledPairedRegistries(ts, sf, 'bad.ts');
    assert.equal(hits.length, 1);
    assert.ok(hits[0]?.includes('createRouter'));
  });
});
