import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { resolveParallelTasks } from '../taskResolver.ts';

describe('resolveParallelTasks', () => {
  it('resolves package.json scripts, node scripts, and executable paths', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-task-res-'));
    try {
      fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ scripts: { lint: 'echo ok' } }));
      fs.writeFileSync(path.join(dir, 'run.ts'), 'export {};\n');
      const binPath = path.join(dir, 'tool.sh');
      fs.writeFileSync(binPath, '#!/bin/sh\necho hi\n');
      fs.chmodSync(binPath, 0o755);

      const res = resolveParallelTasks(['npm:lint', 'lint', 'run.ts', 'exec:tool.sh'], dir);
      assert.deepEqual(res.errors, []);
      assert.equal(res.tasks.length, 4);
      assert.equal(res.tasks[0]?.kind, 'npm-script');
      assert.equal(res.tasks[2]?.kind, 'node-script');
      assert.equal(res.tasks[3]?.kind, 'executable');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('reports errors on empty targets, malformed package.json, and missing targets', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-task-err-'));
    try {
      assert.match(resolveParallelTasks(['  '], dir).errors[0] ?? '', /Provide at least one/);

      fs.writeFileSync(path.join(dir, 'package.json'), '{bad json');
      assert.match(resolveParallelTasks(['lint'], dir).errors[0] ?? '', /Failed to parse package.json/);

      fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ scripts: {} }));
      const missing = resolveParallelTasks(['npm:nope', 'exec:missing.sh', 'ghost.ts'], dir);
      assert.equal(missing.errors.length, 3);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
