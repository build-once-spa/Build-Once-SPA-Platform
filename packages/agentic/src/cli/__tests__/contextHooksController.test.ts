import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { handleContextHooksCommand } from '../contextHooksController.ts';

describe('agentic cli contextHooksController', () => {
  it('returns config error when hooks are unset and validates configured agent hooks', () => {
    const text = (v: string) => v;
    assert.equal(handleContextHooksCommand(process.cwd(), null, text).statusCode, 400);

    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-hooks-'));
    try {
      fs.writeFileSync(path.join(dir, 'hook.sh'), '#!/bin/sh\nexit 0\n', { mode: 0o755 });
      fs.writeFileSync(
        path.join(dir, 'settings.json'),
        JSON.stringify({ hooks: { PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command: './hook.sh' }] }] } }),
      );

      const res = handleContextHooksCommand(
        dir,
        {
          git: null,
          agents: [{
            harness: 'claude',
            specFile: 'settings.json',
            scriptRoot: '.',
            expectedNames: ['hooks'],
            scriptPaths: { hooks: 'hook.sh' },
            requiredMatcher: 'Bash',
            requiredType: 'command',
          }],
        },
        text,
      );
      assert.equal(res.statusCode, 200);
      assert.equal(res.ok, true);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
