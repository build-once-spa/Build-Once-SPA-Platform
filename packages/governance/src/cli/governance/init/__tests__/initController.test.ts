import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { dispatchGovernanceCli } from '#cli/core/router.ts';

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('initController', () => {
  it('prints human-readable quickstart summary and returns 400 on missing root', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-init-cli-'));
    tempDirs.push(dir);

    const okRes = await dispatchGovernanceCli(['init', '--root', dir, '--dry-run'], { cwd: dir });
    assert.equal(okRes.ok, true);
    assert.match(okRes.rawText ?? '', /Dry run: would write/);

    const errRes = await dispatchGovernanceCli(['init', '--root', path.join(dir, 'missing')], { cwd: dir });
    assert.equal(errRes.ok, false);
    assert.equal(errRes.statusCode, 400);
  });

  it('supports --brownfield dry-run and writes brownfield config + ratchet baseline', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-init-brownfield-'));
    tempDirs.push(dir);
    fs.mkdirSync(path.join(dir, 'src', 'utils'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'src', 'utils', 'legacy.ts'), 'export const legacy = (x: any) => x;\n');

    const dryRes = await dispatchGovernanceCli([
      'init',
      '--root',
      dir,
      '--brownfield',
      '--dry-run',
    ], { cwd: dir });
    assert.equal(dryRes.ok, true);
    assert.match(dryRes.rawText ?? '', /Ratchet baseline: would write/);
    assert.match(dryRes.rawText ?? '', /Next \(Week-1 brownfield\):/);
    assert.equal(fs.existsSync(path.join(dir, '.build-once', 'ratchet-baseline.json')), false);

    const writeRes = await dispatchGovernanceCli([
      'init',
      '--root',
      dir,
      '--brownfield',
    ], { cwd: dir });
    assert.equal(writeRes.ok, true);
    assert.match(writeRes.rawText ?? '', /Created .*build-once-spa\.config\.ts/);
    assert.equal(fs.existsSync(path.join(dir, 'build-once-spa.config.ts')), true);
    assert.equal(fs.existsSync(path.join(dir, '.build-once', 'ratchet-baseline.json')), true);
  });
});
