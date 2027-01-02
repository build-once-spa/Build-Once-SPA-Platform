import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { dispatchAgenticCli } from '#agentic/cli/router';

describe('cli/handlers/delegateController (#138 Slice 2)', () => {
  it('runs delegate --dry-run and rejects depth > 1 or Zone 1 flags', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-del-cli-'));
    try {
      const cfgPath = path.join(tmp, 'build-once-spa.config.json');
      fs.writeFileSync(
        cfgPath,
        JSON.stringify({
          subagents: {
            auditor: { description: 'Read-only auditor', taskClass: 'read-only-audit' },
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

      const dryRes = await dispatchAgenticCli(
        [
          'delegate',
          '--subagent', 'auditor',
          '--objective', 'Audit src',
          '--harness', 'codex',
          '--root', tmp,
          '--config', cfgPath,
          '--dry-run',
          '--compact',
        ],
        { cwd: tmp },
      );
      assert.equal(dryRes.ok, true);
      assert.equal(dryRes.rawText?.includes('DELEGATE DRY_RUN subagent=auditor harness=codex'), true);

      const depthDeny = await dispatchAgenticCli(
        [
          'delegate',
          '--subagent',
          'auditor',
          '--objective',
          'Audit',
          '--depth',
          '2',
          '--root',
          tmp,
          '--config',
          cfgPath,
          '--dry-run',
        ],
        { cwd: tmp },
      );
      assert.equal(depthDeny.ok, false);
      assert.equal(depthDeny.exitCode, 1);

      const zone1Deny = await dispatchAgenticCli(
        [
          'delegate',
          '--subagent',
          'auditor',
          '--objective',
          'Merge',
          '--zone1-requested',
          '--root',
          tmp,
          '--config',
          cfgPath,
          '--dry-run',
        ],
        { cwd: tmp },
      );
      assert.equal(zone1Deny.ok, false);
      assert.equal(zone1Deny.exitCode, 1);

      const missingArgs = await dispatchAgenticCli(['delegate', '--dry-run'], { cwd: tmp });
      assert.equal(missingArgs.ok, false);
      assert.equal(missingArgs.exitCode, 2);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
