import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseMetricsCliArgs } from '../repoMetricsCliArgs.ts';

describe('repoMetricsCliArgs', () => {
  it('parses capture flags and rejects missing flag values', () => {
    const ok = parseMetricsCliArgs([
      'capture',
      '--repo',
      'a',
      '--cmd',
      'npm test',
      '--pack',
      '--extended',
      '--json',
    ]);
    assert.equal(ok.subcommand, 'capture');
    assert.deepEqual(ok.roots, ['a']);
    assert.deepEqual(ok.commands, ['npm test']);
    assert.equal(ok.pack, true);
    assert.equal(ok.extended, true);
    assert.equal(ok.jsonStdout, true);

    const err = parseMetricsCliArgs(['capture', '--repo']);
    assert.match(err.error ?? '', /Flag --repo requires a value/);
  });
});
