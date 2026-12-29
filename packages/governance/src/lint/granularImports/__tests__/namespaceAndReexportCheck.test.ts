import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { DEFAULT_GRANULAR_IMPORTS_CONFIG } from '#config/defaults/encapsulationDefaults.ts';
import { checkNamespaceAndReexportInFile } from '../namespaceAndReexportCheck.ts';

describe('checkNamespaceAndReexportInFile', () => {
  it('bans unallowlisted namespace imports and all external/local wildcard re-exports by default', () => {
    const code = [
      "import * as fs from 'node:fs';",
      "import * as ts from 'typescript';",
      "import * as core from '@openwebclient/core';",
      "import type * as TypesNs from '@openwebclient/types';",
      "export * from './local/index.ts';",
      "export type * from '../shared/types.ts';",
      "export * from '#internal/helpers.ts';",
      "export * from '@openwebclient/core';",
      "export type * from '@openwebclient/types';",
      'export const ref: TypesNs.Foo | undefined = undefined;',
      'export const refs = [fs, ts, core];',
    ].join('\n');

    const sf = ts.createSourceFile('src/mod.ts', code, ts.ScriptTarget.Latest, true);
    const hits = checkNamespaceAndReexportInFile(ts, sf, 'src/mod.ts', DEFAULT_GRANULAR_IMPORTS_CONFIG);

    assert.equal(hits.length, 6);
    assert.ok(hits.some((h) => h.includes('no-namespace-import') && h.includes('@openwebclient/core')));
    assert.ok(hits.some((h) => h.includes('local wildcard re-export') && h.includes('./local/index.ts')));
    assert.ok(hits.some((h) => h.includes('local wildcard re-export') && h.includes('export type * from') && h.includes('../shared/types.ts')));
    assert.ok(hits.some((h) => h.includes('local wildcard re-export') && h.includes('#internal/helpers.ts')));
    assert.ok(hits.some((h) => h.includes('external wildcard re-export') && h.includes('@openwebclient/core')));
    assert.ok(hits.some((h) => h.includes('external wildcard re-export') && h.includes('export type * from') && h.includes('@openwebclient/types')));

    const optOutLocalHits = checkNamespaceAndReexportInFile(ts, sf, 'src/mod.ts', {
      ...DEFAULT_GRANULAR_IMPORTS_CONFIG,
      allowNamespaceFor: ['node:*', 'typescript', '@openwebclient/*'],
      checkNoLocalWildcardReexport: false,
    });
    assert.equal(optOutLocalHits.length, 2);
    assert.ok(optOutLocalHits.every((h) => h.includes('external wildcard re-export')));
  });
});
