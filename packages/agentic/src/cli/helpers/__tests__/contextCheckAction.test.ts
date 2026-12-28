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

      const initRes = await handleContextLifecycleSubcommand({ sub: 'init', event, rootDir: dir, loaded, dryRun: false, text });
      assert.equal(initRes.statusCode, 200);

      const handoffRes = await handleContextLifecycleSubcommand({ sub: 'handoff', event, rootDir: dir, loaded, dryRun: true, text });
      assert.equal(handoffRes.statusCode, 200);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
