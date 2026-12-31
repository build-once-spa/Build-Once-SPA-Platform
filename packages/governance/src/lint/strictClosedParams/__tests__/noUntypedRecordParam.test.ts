import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { checkNoUntypedRecordParam } from '../noUntypedRecordParam.ts';

describe('no-untyped-record-param', () => {
  it('flags Record<string, unknown> on exported domain params outside telemetry/extensibility seams', () => {
    const bad = ts.createSourceFile('a.ts', `export const cfg = (opts: Record<string, unknown>): void => { void opts; };\n`, ts.ScriptTarget.Latest, true);
    const hits = checkNoUntypedRecordParam(ts, bad, 'src/router/config.ts');
    assert.equal(hits.length, 1);
    assert.match(hits[0] ?? '', /no-untyped-record-param/);

    const exemptParam = ts.createSourceFile('a.ts', `export const log = (metadata: Readonly<Record<string, unknown>>): void => { void metadata; };\n`, ts.ScriptTarget.Latest, true);
    assert.deepEqual(checkNoUntypedRecordParam(ts, exemptParam, 'src/router/config.ts'), []);

    assert.deepEqual(checkNoUntypedRecordParam(ts, bad, 'src/telemetry/emit.ts'), []);
  });
});
