import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { applyContextInstallPlan, computeContextInstallDrift } from '../contextInstall.ts';

describe('contextInstall', () => {
  it('computes drift for missing/stale files, directories, and pointers and applies idempotently', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-ctx-inst-'));
    try {
      const srcFile = path.join(dir, 'src/AGENTS.md');
      const dstFile = path.join(dir, 'dst/AGENTS.md');
      const srcDir = path.join(dir, 'src/mods');
      const dstDir = path.join(dir, 'dst/mods');
      const pointerFile = path.join(dir, 'dst/POINTER.md');

      fs.mkdirSync(path.join(srcDir, '__pycache__'), { recursive: true });
      fs.writeFileSync(srcFile, 'hello');
      fs.writeFileSync(path.join(srcDir, 'a.md'), 'mod-a');
      fs.writeFileSync(path.join(srcDir, '__pycache__', 'audit_guide.cpython-312.pyc'), 'pyc');
      fs.writeFileSync(path.join(srcDir, 'stray.pyc'), 'pyc');

      const plan = {
        files: [{ from: srcFile, to: dstFile }],
        directories: [{ from: srcDir, to: dstDir }],
        pointers: [{ path: pointerFile, content: 'ptr' }],
      };

      const before = computeContextInstallDrift(plan);
      assert.equal(before.ok, false);
      assert.equal(before.drift.length, 3);

      const dry = applyContextInstallPlan(plan, { dryRun: true });
      assert.equal(dry.written, 3);
      assert.equal(fs.existsSync(dstFile), false);

      const applied = applyContextInstallPlan(plan);
      assert.equal(applied.written, 3);
      assert.equal(computeContextInstallDrift(plan).ok, true);
      assert.equal(fs.existsSync(path.join(dstDir, '__pycache__')), false);
      assert.equal(fs.existsSync(path.join(dstDir, 'stray.pyc')), false);

      const noop = applyContextInstallPlan(plan);
      assert.equal(noop.written, 0);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
