import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { loadGovernanceConfig } from '@build-once-spa/governance/config';
import { handleHandoffArtifactAction } from '../handoffArtifactAction.ts';

describe('agentic cli handoffArtifactAction', () => {
  it('renders valid handoff artifact template and checks artifact files', async () => {
    const text = (v: string) => v;
    const tplRes = handleHandoffArtifactAction(
      {
        command: 'context',
        flags: { template: true },
        cwd: process.cwd(),
        services: { loadGovernanceConfig },
      },
      process.cwd(),
      text,
    );
    assert.equal(tplRes?.statusCode, 200);

    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-ha-'));
    try {
      const missing = handleHandoffArtifactAction(
        {
          command: 'context',
          flags: { check: 'missing.md' },
          cwd: dir,
          services: { loadGovernanceConfig },
        },
        dir,
        text,
      );
      assert.equal(missing?.statusCode, 400);

      fs.writeFileSync(path.join(dir, 'empty.md'), '# Empty\n');
      const fail = handleHandoffArtifactAction(
        {
          command: 'context',
          flags: { check: 'empty.md', require: 'merge-queue' },
          cwd: dir,
          services: { loadGovernanceConfig },
        },
        dir,
        text,
      );
      assert.equal(fail?.statusCode, 422);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
