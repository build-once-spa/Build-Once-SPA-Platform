import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { checkSilentFallbackResolvers } from '../silentFallbackCheck.ts';

describe('checkSilentFallbackResolvers', () => {
  it('allows closed-world resolvers that throw on unknown keys', () => {
    const code = `
      export function resolveView(key: string, views: Record<string, () => void>) {
        const v = views[key];
        if (!v) throw new Error('Unknown key');
        return v;
      }
    `;
    const sf = ts.createSourceFile('ok.ts', code, ts.ScriptTarget.Latest, true);
    assert.deepEqual(checkSilentFallbackResolvers(ts, sf, 'ok.ts'), []);
  });

  it('flags silent default fallbacks inside closed-world resolvers', () => {
    const code = `
      export function resolveLoader(key: string, core: { home: () => void }) {
        if (!key) return core.home;
        return core.home;
      }
      export const resolveHandler = (key: string, handlers: Record<string, () => void>) =>
        handlers[key] ?? handlers.default;
    `;
    const sf = ts.createSourceFile('bad.ts', code, ts.ScriptTarget.Latest, true);
    const hits = checkSilentFallbackResolvers(ts, sf, 'bad.ts');
    assert.equal(hits.length, 3);
  });
});
