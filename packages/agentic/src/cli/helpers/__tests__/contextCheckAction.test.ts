import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { loadGovernanceConfig } from '@build-once-spa/governance/config';
import { handleContextLifecycleSubcommand } from '../contextCheckAction.ts';

describe('agentic cli helpers contextCheckAction', () => {
  it('scaffolds context via init and runs check/handoff dry-run', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-cca-'));
    try {
      const loaded = await loadGovernanceConfig(dir);
      const event = {
        command: 'context',
        flags: {},
        cwd: dir,
        services: { loadGovernanceConfig: async () => loaded },
      };
      const text = (v: string) => v;

      const initRes = await handleContextLifecycleSubcommand({
        sub: 'init',
        event,
        rootDir: dir,
        loaded,
        dryRun: false,
        text,
      });
      assert.equal(initRes.statusCode, 200);

      const handoffRes = await handleContextLifecycleSubcommand({
        sub: 'handoff',
        event,
        rootDir: dir,
        loaded,
        dryRun: true,
        text,
      });
      assert.equal(handoffRes.statusCode, 200);

      fs.writeFileSync(path.join(dir, 'AGENTS.md'), '# Hand-authored AGENTS.md\n');
      const refusedInit = await handleContextLifecycleSubcommand({
        sub: 'init',
        event,
        rootDir: dir,
        loaded,
        dryRun: false,
        text,
      });
      assert.equal(refusedInit.ok, false);
      assert.equal(refusedInit.statusCode, 422);

      const refusedSync = await handleContextLifecycleSubcommand({
        sub: 'sync',
        event,
        rootDir: dir,
        loaded,
        dryRun: false,
        text,
      });
      assert.equal(refusedSync.ok, false);
      assert.equal(refusedSync.statusCode, 422);
      assert.equal(fs.readFileSync(path.join(dir, 'AGENTS.md'), 'utf8'), '# Hand-authored AGENTS.md\n');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
