import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { checkNoSynonymAliases } from '../noSynonymAliasesCheck.ts';

describe('checkNoSynonymAliases', () => {
  it('flags pure identity export type synonyms and 1:1 pass-through wrappers in apps/', () => {
    const src = [
      "import { type AppNavItem, applyShellDisplayLayout } from '@openwebclient/app-kit';",
      'export type WorkbenchNavItem = AppNavItem;',
      'export const applyWorkbenchDisplayLayout = (shellEl: unknown, layout: unknown) => applyShellDisplayLayout(shellEl, layout);',
    ].join('\n');
    const sf = ts.createSourceFile('apps/workbench/src/routes.ts', src, ts.ScriptTarget.Latest, true);
    const hits = checkNoSynonymAliases(ts, sf, src, 'apps/workbench/src/routes.ts', false);
    assert.equal(hits.length, 2);
    assert.ok(hits[0]?.includes('WorkbenchNavItem = AppNavItem'));
    assert.ok(hits[1]?.includes('applyWorkbenchDisplayLayout'));
  });

  it('allows generic specializations, @deprecated aliases, and non-app packages', () => {
    const src = [
      "import { type AppRouteMatch, applyShellDisplayLayout } from '@openwebclient/app-kit';",
      'export type WorkbenchRouteMatch = AppRouteMatch<string>;',
      '/** @deprecated Remove in v2.0 */',
      'export type LegacyNavItem = AppRouteMatch;',
      'export const applyWithDefault = (shellEl: unknown) => applyShellDisplayLayout(shellEl, "tv");',
    ].join('\n');
    const sf = ts.createSourceFile('apps/workbench/src/routes.ts', src, ts.ScriptTarget.Latest, true);
    assert.deepEqual(checkNoSynonymAliases(ts, sf, src, 'apps/workbench/src/routes.ts', false), []);
    assert.deepEqual(checkNoSynonymAliases(ts, sf, src, 'packages/core/src/routes.ts', false), []);
  });
});
