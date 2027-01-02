import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { createInMemoryVcsAdapter } from '#vcs/inMemoryVcsAdapter.ts';
import { createDefaultPipelineSpec } from '../pipelineSpec.ts';
import { runVerifyPipeline } from '../runVerifyPipeline.ts';
import { verifyTreeStamp } from '../verifiedTreeStamp.ts';

describe('runVerifyPipeline', () => {
  it('runs steps, checks lockfile parity, and writes a valid verified-tree stamp', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-verify-pipe-'));
    try {
      const vcs = createInMemoryVcsAdapter({
        branch: 'feat/620-s2',
        treeSha: 'tree-abc',
        headSha: 'head-123',
        clean: true,
      });
      const spec = createDefaultPipelineSpec({ requireLockfileParity: false });
      const res = runVerifyPipeline({
        rootDir: dir,
        spec,
        vcs,
        runStep: () => ({ ok: true, exitCode: 0 }),
        now: () => '2026-12-30T00:00:00.000Z',
      });

      assert.equal(res.ok, true);
      assert.equal(res.passedSteps.length, spec.steps.length);
      assert.equal(verifyTreeStamp(dir, vcs, res.pipelineHash).ok, true);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('fails closed when a required step fails or working tree is dirty', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-verify-fail-'));
    try {
      const dirtyVcs = createInMemoryVcsAdapter({ branch: 'feat/620-s2', clean: false });
      const spec = createDefaultPipelineSpec({ requireLockfileParity: false });
      assert.equal(runVerifyPipeline({ rootDir: dir, spec, vcs: dirtyVcs }).ok, false);

      const cleanVcs = createInMemoryVcsAdapter({ branch: 'feat/620-s2', clean: true });
      const failed = runVerifyPipeline({
        rootDir: dir,
        spec,
        vcs: cleanVcs,
        runStep: (cmd) => (cmd.includes('lint') ? { ok: false, exitCode: 1 } : { ok: true, exitCode: 0 }),
      });
      assert.equal(failed.ok, false);
      assert.equal(failed.failedStep, 'lint');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
