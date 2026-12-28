import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { DEFAULT_GRANULAR_IMPORTS_CONFIG } from '#config/defaults/encapsulationDefaults.ts';
import { checkNamespaceAndReexportInFile } from '../namespaceAndReexportCheck.ts';

describe('checkNamespaceAndReexportInFile', () => {
  it('bans unallowlisted namespace imports and external wildcard re-exports while permitting allowlisted and local barrels', () => {
    const code = [
      "import * as fs from 'node:fs';",
      "import * as ts from 'typescript';",
      "import * as core from '@openwebclient/core';",
      "import type * as TypesNs from '@openwebclient/types';",
      "export * from './local/index.ts';",
      "export * from '@openwebclient/core';",
      "export type * from '@openwebclient/types';",
      'export const ref: TypesNs.Foo | undefined = undefined;',
      'export const refs = [fs, ts, core];',
    ].join('\n');

    const sf = ts.createSourceFile('src/mod.ts', code, ts.ScriptTarget.Latest, true);
    const hits = checkNamespaceAndReexportInFile(ts, sf, 'src/mod.ts', DEFAULT_GRANULAR_IMPORTS_CONFIG);

    assert.equal(hits.length, 2);
    assert.ok(hits.some((h) => h.includes('no-namespace-import') && h.includes('@openwebclient/core')));
    assert.ok(hits.some((h) => h.includes('no-wildcard-reexport') && h.includes('@openwebclient/core')));

    const allowlistedHits = checkNamespaceAndReexportInFile(ts, sf, 'src/mod.ts', {
      ...DEFAULT_GRANULAR_IMPORTS_CONFIG,
      allowNamespaceFor: ['node:*', 'typescript', '@openwebclient/*'],
    });
    assert.equal(allowlistedHits.length, 1);
    assert.ok(allowlistedHits[0]?.includes('no-wildcard-reexport'));
  });
});
