import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { dispatchAgenticCli } from '#agentic/cli/router';
import { checkContextSubagents } from '../contextCheckSubagents.ts';

describe('cli/helpers/contextCheckSubagents (#138)', () => {
  it('returns empty errors when unconfigured and detects subagent drift in context check', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-ctx-sub-'));
    try {
      const none = await checkContextSubagents(tmp, null);
      assert.equal(none.report, null);
      assert.equal(none.errors.length, 0);

      const cfgPath = path.join(tmp, 'build-once-spa.config.json');
      fs.writeFileSync(
        cfgPath,
        JSON.stringify({
          subagents: { verifier: { description: 'Runs checks', taskClass: 'code-and-unit-test' } },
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

      await dispatchAgenticCli(['context', 'init', '--root', tmp], { cwd: tmp });
      await dispatchAgenticCli([
        'context',
        'sync',
        '--root',
        tmp,
        '--config',
        cfgPath,
      ], { cwd: tmp });

      const failCtx = await dispatchAgenticCli([
        'context',
        'check',
        '--root',
        tmp,
        '--config',
        cfgPath,
      ], { cwd: tmp });
      assert.equal(failCtx.ok, false);

      await dispatchAgenticCli([
        'subagents',
        'sync',
        '--root',
        tmp,
        '--config',
        cfgPath,
      ], { cwd: tmp });
      const passCtx = await dispatchAgenticCli([
        'context',
        'check',
        '--root',
        tmp,
        '--config',
        cfgPath,
      ], { cwd: tmp });
      assert.equal(passCtx.ok, true);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
