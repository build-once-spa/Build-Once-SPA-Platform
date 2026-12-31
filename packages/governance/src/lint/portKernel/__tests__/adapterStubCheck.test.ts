import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { checkAdapterNotImplementedStubs } from '../adapterStubCheck.ts';

describe('adapterStubCheck', () => {
  it('flags NotImplemented and NotSupported throws inside backend adapters', () => {
    const sf = ts.createSourceFile(
      'packages/backend-ott/src/playback.ts',
      `export const schedule = () => { throw new Error('Not supported by OTT'); };`,
      ts.ScriptTarget.Latest,
      true,
    );
    const hits = checkAdapterNotImplementedStubs(ts, sf, 'packages/backend-ott/src/playback.ts');
    assert.equal(hits.length, 1);
    assert.ok(hits[0]?.includes('RFC-001-MAXIMAL-UNIVERSAL-PORT-KERNEL'));
  });

  it('ignores non-adapter files and rfc-allow comments', () => {
    const sf = ts.createSourceFile(
      'packages/backend-ott/src/playback.ts',
      `// rfc-allow RFC-001-MAXIMAL-UNIVERSAL-PORT-KERNEL: optional DVR disabled\nexport const dvr = () => { throw new NotImplementedError(); };`,
      ts.ScriptTarget.Latest,
      true,
    );
    assert.equal(checkAdapterNotImplementedStubs(ts, sf, 'packages/backend-ott/src/playback.ts').length, 0);
    assert.equal(checkAdapterNotImplementedStubs(ts, sf, 'packages/ui-player/src/view.ts').length, 0);
  });
});
