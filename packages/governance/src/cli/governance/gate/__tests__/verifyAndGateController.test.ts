import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { createGovernanceServices } from '#cli/core/router.ts';
import type { GovernanceCliEvent } from '#cli/core/types.ts';
import { computePipelineHash, createDefaultPipelineSpec } from '#pipeline/pipelineSpec.ts';
import { writeVerifiedTreeStamp } from '#pipeline/verifiedTreeStamp.ts';
import { createInMemoryVcsAdapter } from '#vcs/inMemoryVcsAdapter.ts';
import { createVerifyAndGateHandlers } from '../verifyAndGateController.ts';

const makeEvent = (command: string, args: string[], flags: Record<string, string | boolean>, cwd: string): GovernanceCliEvent => ({
  command,
  args,
  rawArgs: [...args],
  flags,
  cwd,
  services: createGovernanceServices(),
});

const VALID_BODY = [
  '## Overview\nSummary. Closes #620',
  '## Description\nDetails.',
  '## Testing Instructions\nRun tests.',
  '## Operational Readiness Checklist',
  '- [x] Rollback: revert PR\n- [x] Compatibility: additive\n- [x] Monitoring: exit code\n- [x] Safety: deterministic gates and publish safety',
].join('\n');

describe('verifyAndGateController', () => {
  it('gate pre-push allows matching stamp on feature branch and denies missing/stale/protected', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-gate-prepush-'));
    try {
      const vcs = createInMemoryVcsAdapter({
        branch: 'feat/620-s2',
        treeSha: 't1',
        headSha: 'h1',
        clean: true,
      });
      const gate = createVerifyAndGateHandlers({ vcs })['gate'];
      assert.ok(gate);

      const missing = await gate(makeEvent('gate', ['pre-push'], { root: dir, compact: true }, dir));
      assert.equal(missing.ok, false);

      const pipelineHash = computePipelineHash(createDefaultPipelineSpec());
      writeVerifiedTreeStamp(dir, {
        schemaVersion: '1.0', treeSha: 't1', headSha: 'h1', vcsKind: 'memory', pipelineHash, verifiedAt: '2026-12-30T00:00:00Z', passedSteps: ['lint'],
      });
      const okRes = await gate(makeEvent('gate', ['pre-push'], { root: dir, compact: true }, dir));
      assert.equal(okRes.ok, true);

      vcs.setState({ treeSha: 't2' });
      assert.equal((await gate(makeEvent('gate', ['pre-push'], { root: dir }, dir))).ok, false);

      vcs.setState({ branch: 'main', treeSha: 't1' });
      assert.equal((await gate(makeEvent('gate', ['pre-push'], { root: dir }, dir))).ok, false);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('gate pre-submit allows valid PR body and denies missing checklist/ticket', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-gate-presubmit-'));
    try {
      const gate = createVerifyAndGateHandlers()['gate'];
      assert.ok(gate);
      const pass = await gate(makeEvent('gate', ['pre-submit'], {
        root: dir, title: 'feat(governance): add gate', body: VALID_BODY, compact: true,
      }, dir));
      assert.equal(pass.ok, true);

      const fail = await gate(makeEvent('gate', ['pre-submit'], {
        root: dir, title: 'bad title', body: 'no sections', compact: true,
      }, dir));
      assert.equal(fail.ok, false);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
