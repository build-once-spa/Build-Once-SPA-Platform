import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { executeWorkspaceWaves } from '../run-workspace-waves.ts';

describe('tools/run-workspace-waves', () => {
  it('runs concurrent wave tasks and propagates task failures', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-waves-'));
    try {
      await executeWorkspaceWaves([[
        {
          label: 'ok-1',
          command: process.execPath,
          args: ['-e', 'process.exit(0)'],
          cwd: dir,
        },
        {
          label: 'ok-2',
          command: process.execPath,
          args: ['-e', 'process.exit(0)'],
          cwd: dir,
        },
      ]]);

      await assert.rejects(
        () =>
          executeWorkspaceWaves([[
            {
              label: 'fail-task',
              command: process.execPath,
              args: ['-e', 'console.error("boom"); process.exit(2)'],
              cwd: dir,
            },
          ]]),
        /Wave 1 failed in fail-task/,
      );
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
