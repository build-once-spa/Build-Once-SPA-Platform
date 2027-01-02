import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { freezeAbControlPack, runAbWorktreeStudy } from '../abWorktreeRunner.ts';
import type { AbArmSpec, AbTrialTask, AbWorktreeGitPort } from '../abStudyContract.ts';

const T0_SPEC: AbArmSpec = {
  arm: 'T0',
  commitSha: 'aaaaaaa1111111',
  label: 'baseline',
  modelId: 'model-a',
};

const T1_SPEC: AbArmSpec = {
  arm: 'T1',
  commitSha: 'bbbbbbb2222222',
  label: 'treatment',
  modelId: 'model-a',
};

const TASKS: readonly AbTrialTask[] = [
  { taskId: 'task-1', prompt: 'Fix strict TS error in foo.ts', taskClass: 'code-and-unit-test' },
  { taskId: 'task-2', prompt: 'Audit README links', taskClass: 'docs-only' },
  { taskId: 'task-3', prompt: 'Inspect IAM policy', taskClass: 'read-only-audit' },
];

describe('benchmark abWorktreeRunner', () => {
  it('prepares isolated T0/T1 worktrees at pinned SHAs, freezes identical control packs, and interleaves order', async () => {
    const added: string[] = [];
    const removed: string[] = [];
    const seenOrders: string[] = [];
    const seenPackHashes: Record<string, string[]> = {};

    const git: AbWorktreeGitPort = {
      async addWorktree(_repoRoot, worktreePath, commitSha) {
        added.push(`${worktreePath}@${commitSha}`);
      },
      async removeWorktree(_repoRoot, worktreePath) {
        removed.push(worktreePath);
      },
    };

    const artifact = await runAbWorktreeStudy({
      studyId: 'study-001',
      repoRoot: '/repo',
      worktreeBaseDir: '/tmp/wt',
      t0Spec: T0_SPEC,
      t1Spec: T1_SPEC,
      tasks: TASKS,
      orderingMode: 'interleaved',
      git,
      now: () => 1_700_000_000_000,
      runTrial: async (input) => {
        seenOrders.push(`${input.pairIndex}:${input.arm}`);
        const list = seenPackHashes[input.taskId] ?? [];
        list.push(input.controlPack.promptSha256);
        seenPackHashes[input.taskId] = list;
        return {
          durationMs: input.arm === 'T0' ? 1200 : 900,
          totalTokens: input.arm === 'T0' ? 4000 : 2500,
          stepCount: input.arm === 'T0' ? 8 : 5,
          firstPassGatePassed: input.arm === 'T1',
          exitCode: 0,
        };
      },
    });

    assert.equal(artifact.schemaVersion, '1.0.0');
    assert.equal(artifact.trials.length, 3);
    assert.deepEqual(seenOrders, [
      '0:T0',
      '0:T1',
      '1:T1',
      '1:T0',
      '2:T0',
      '2:T1',
    ]);
    assert.equal(added.length, 6);
    assert.equal(removed.length, 6);
    assert.equal(added[0], '/tmp/wt/study-001/pair-0-t0@aaaaaaa1111111');
    assert.equal(added[1], '/tmp/wt/study-001/pair-0-t1@bbbbbbb2222222');

    for (const task of TASKS) {
      const hashes = seenPackHashes[task.taskId];
      assert.ok(hashes && hashes.length === 2);
      assert.equal(hashes[0], hashes[1]);
    }
  });

  it('produces deterministic randomized trial ordering from seed and cleans up on error', async () => {
    const removed: string[] = [];
    const git: AbWorktreeGitPort = {
      async addWorktree() { },
      async removeWorktree(_repoRoot, worktreePath) {
        removed.push(worktreePath);
      },
    };

    const runWithSeed = (seed: number) =>
      runAbWorktreeStudy({
        studyId: 'study-rand',
        repoRoot: '/repo',
        worktreeBaseDir: '/tmp/wt',
        t0Spec: T0_SPEC,
        t1Spec: T1_SPEC,
        tasks: TASKS,
        orderingMode: 'randomized',
        seed,
        git,
        runTrial: async () => ({
          durationMs: 100,
          totalTokens: 50,
          stepCount: 1,
          firstPassGatePassed: true,
          exitCode: 0,
        }),
      });

    const firstRun = await runWithSeed(12345);
    const secondRun = await runWithSeed(12345);
    assert.deepEqual(firstRun.trials.map((t) => t.order), secondRun.trials.map((t) => t.order));

    await assert.rejects(
      () =>
        runAbWorktreeStudy({
          studyId: 'study-fail',
          repoRoot: '/repo',
          worktreeBaseDir: '/tmp/wt',
          t0Spec: T0_SPEC,
          t1Spec: T1_SPEC,
          tasks: TASKS.slice(0, 1),
          git,
          runTrial: async () => {
            throw new Error('RUNNER_BOOM');
          },
        }),
      /RUNNER_BOOM/,
    );
    assert.equal(removed.length, 14);
  });

  it('rejects unpinned SHAs and freezes control pack immutably', async () => {
    const firstTask = TASKS[0];
    assert.ok(firstTask);
    const pack = freezeAbControlPack(firstTask);
    assert.equal(Object.isFrozen(pack), true);
    assert.equal(pack.promptSha256.length, 64);

    await assert.rejects(
      () =>
        runAbWorktreeStudy({
          studyId: 'study-bad-sha',
          repoRoot: '/repo',
          worktreeBaseDir: '/tmp/wt',
          t0Spec: { ...T0_SPEC, commitSha: 'main' },
          t1Spec: T1_SPEC,
          tasks: TASKS,
          git: { async addWorktree() { }, async removeWorktree() { } },
          runTrial: async () => ({
            durationMs: 1,
            totalTokens: 1,
            stepCount: 1,
            firstPassGatePassed: true,
            exitCode: 0,
          }),
        }),
      /AB_UNPINNED_SHA/,
    );
  });
});
