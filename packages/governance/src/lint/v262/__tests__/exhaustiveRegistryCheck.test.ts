import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { checkExhaustiveTypedRegistries } from '../exhaustiveRegistryCheck.ts';

describe('checkExhaustiveTypedRegistries', () => {
  it('flags Partial<Record<...ViewId, ...>>, Record<string, ...> registries, and unfrozen constant maps', () => {
    const src = [
      "type ViewId = 'home' | 'settings';",
      'export const viewRoutes: Partial<Record<ViewId, string>> = {};',
      'export const viewLoaders: Record<string, () => void> = {};',
      "export const SHELL_EVENTS = { READY: 'shell:ready' };",
    ].join('\n');
    const sf = ts.createSourceFile('src/routes.ts', src, ts.ScriptTarget.Latest, true);
    const hits = checkExhaustiveTypedRegistries(ts, sf, 'src/routes.ts', false);
    assert.equal(hits.length, 3);
    assert.ok(hits[0]?.includes('Partial<Record<...>>'));
    assert.ok(hits[1]?.includes('Record<string, ...>'));
    assert.ok(hits[2]?.includes('as const'));
  });

  it('passes exhaustive Record<UnionId, ...> registries and as-const constant maps', () => {
    const src = [
      "type ViewId = 'home' | 'settings';",
      "export const viewRoutes: Record<ViewId, string> = { home: '/', settings: '/settings' };",
      "export const SHELL_EVENTS = { READY: 'shell:ready' } as const;",
    ].join('\n');
    const sf = ts.createSourceFile('src/routes.ts', src, ts.ScriptTarget.Latest, true);
    assert.deepEqual(checkExhaustiveTypedRegistries(ts, sf, 'src/routes.ts', false), []);
  });
});
