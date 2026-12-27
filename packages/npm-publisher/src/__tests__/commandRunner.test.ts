import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { defaultCommandRunner } from '../commandRunner.ts';

describe('npm-publisher commandRunner', () => {
  it('executes commands cleanly and captures non-zero exit codes without throwing', async () => {
    const okRes = await defaultCommandRunner(process.execPath, ['-e', 'process.stdout.write("hello")'], {
      cwd: process.cwd(),
      env: process.env,
    });
    assert.equal(okRes.ok, true);
    assert.equal(okRes.code, 0);
    assert.equal(okRes.stdout, 'hello');

    const errRes = await defaultCommandRunner(process.execPath, ['-e', 'process.stderr.write("bad"); process.exit(3)'], {
      cwd: process.cwd(),
      env: process.env,
    });
    assert.equal(errRes.ok, false);
    assert.equal(errRes.code, 3);
    assert.equal(errRes.stderr, 'bad');
  });
});
