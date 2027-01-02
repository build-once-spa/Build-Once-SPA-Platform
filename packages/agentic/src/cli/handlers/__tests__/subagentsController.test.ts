import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { dispatchAgenticCli } from '#agentic/cli/router';

describe('cli/handlers/subagentsController (#138)', () => {
  it('syncs 5-harness subagent adapters and reports drift via subagents check', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-sub-cli-'));
    try {
      const cfgPath = path.join(tmp, 'build-once-spa.config.json');
      fs.writeFileSync(
        cfgPath,
        JSON.stringify({
          subagents: {
            verifier: {
              description: 'Runs unit tests and lint',
              taskClass: 'code-and-unit-test',
              skills: ['multi-repo-verify'],
            },
          },
          delegation: {
            maxDepth: 1,
            maxParallel: 2,
            adapters: [
              'agy',
              'opencode',
              'claude',
              'codex',
              'copilot',
            ],
          },
        }),
        'utf8',
      );

      const checkMissing = await dispatchAgenticCli([
        'subagents',
        'check',
        '--root',
        tmp,
        '--config',
        cfgPath,
      ], { cwd: tmp });
      assert.equal(checkMissing.ok, false);
      assert.equal(checkMissing.exitCode, 1);

      const syncRes = await dispatchAgenticCli([
        'subagents',
        'sync',
        '--root',
        tmp,
        '--config',
        cfgPath,
      ], { cwd: tmp });
      assert.equal(syncRes.ok, true);
      assert.equal(fs.existsSync(path.join(tmp, '.agents/agents/verifier.md')), true);
      assert.equal(fs.existsSync(path.join(tmp, '.opencode/agents/verifier.md')), true);
      assert.equal(fs.existsSync(path.join(tmp, '.claude/agents/verifier.md')), true);
      assert.equal(fs.existsSync(path.join(tmp, '.codex/agents/verifier.toml')), true);
      assert.equal(fs.existsSync(path.join(tmp, '.github/agents/verifier.agent.md')), true);

      const checkClean = await dispatchAgenticCli([
        'subagents',
        'check',
        '--root',
        tmp,
        '--config',
        cfgPath,
      ], { cwd: tmp });
      assert.equal(checkClean.ok, true);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
