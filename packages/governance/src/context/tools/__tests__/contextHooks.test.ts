import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { formatContextHooksReport, validateContextHooks } from '../contextHooks.ts';

describe('contextHooks', () => {
  it('validates git hooks and agent hook specs + scripts cleanly', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-ctx-hooks-'));
    try {
      fs.mkdirSync(path.join(dir, '.githooks'), { recursive: true });
      const gitHook = path.join(dir, '.githooks/pre-push');
      fs.writeFileSync(gitHook, '#!/bin/sh\nexit 0\n');
      fs.chmodSync(gitHook, 0o755);

      const agentScript = path.join(dir, '.githooks/check.mjs');
      fs.writeFileSync(agentScript, 'console.log("ok");\n');
      fs.writeFileSync(path.join(dir, 'hooks.json'), JSON.stringify({
        preEdit: { PreToolUse: [{ matcher: 'Edit', hooks: [{ type: 'command', command: 'node .githooks/check.mjs' }] }] },
      }));

      const okRes = validateContextHooks(dir, {
        git: { hooksPath: '.githooks', files: ['.githooks/pre-push'] },
        agents: [{
          harness: 'claude',
          specFile: 'hooks.json',
          scriptRoot: '.',
          expectedNames: ['preEdit'],
          requiredMatcher: 'Edit',
          requiredType: 'command',
          scriptPaths: { preEdit: '.githooks/check.mjs' },
        }],
      }, { readGitHooksPath: () => '.githooks' });

      assert.equal(okRes.ok, true);
      assert.match(formatContextHooksReport(okRes), /problems=0/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
