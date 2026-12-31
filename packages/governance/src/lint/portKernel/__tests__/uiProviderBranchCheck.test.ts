import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { checkUiProviderBranching } from '../uiProviderBranchCheck.ts';

describe('uiProviderBranchCheck', () => {
  it('flags provider-identity branching in UI and app-kit packages', () => {
    const sf = ts.createSourceFile(
      'packages/ui-player/src/controller.ts',
      `export const fn = (flavor: string) => flavor === 'jellyfin' ? 'a' : 'b';`,
      ts.ScriptTarget.Latest,
      true,
    );
    const hits = checkUiProviderBranching(ts, sf, 'packages/ui-player/src/controller.ts');
    assert.equal(hits.length, 1);
    assert.ok(hits[0]?.includes('RFC-001-MAXIMAL-UNIVERSAL-PORT-KERNEL'));
  });

  it('ignores L0 capability/switchMode checks and non-UI paths', () => {
    const sf = ts.createSourceFile(
      'packages/ui-player/src/controller.ts',
      `export const fn = (switchMode: string) => switchMode === 'server-renegotiate' ? 'a' : 'b';`,
      ts.ScriptTarget.Latest,
      true,
    );
    assert.equal(checkUiProviderBranching(ts, sf, 'packages/ui-player/src/controller.ts').length, 0);
    assert.equal(checkUiProviderBranching(ts, sf, 'packages/backend-jellyfin/src/playback.ts').length, 0);
  });
});
