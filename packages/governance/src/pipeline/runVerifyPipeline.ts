import { execFileSync } from 'node:child_process';
import { STDIO_MODE } from '@build-once-spa/contracts/cli';
import { createGitVcsAdapter } from '../vcs/gitVcsAdapter.ts';
import type { VcsPort } from '../vcs/types.ts';
import { checkOfflineLockfileParity } from './lockfileParity.ts';
import { computePipelineHash, createDefaultPipelineSpec } from './pipelineSpec.ts';
import type { LockfileParityReport, PipelineSpec, VerifiedTreeStamp } from './types.ts';
import { writeVerifiedTreeStamp } from './verifiedTreeStamp.ts';

/** Command runner signature for executing a single `PipelineStepSpec`. */
export type PipelineStepRunner = (
  command: string,
  cwd: string,
) => { readonly ok: boolean; readonly exitCode: number; readonly output?: string };

/** Options for `runVerifyPipeline`. */
export interface RunVerifyPipelineOptions {
  readonly rootDir: string;
  readonly spec?: PipelineSpec;
  readonly vcs?: VcsPort;
  readonly runStep?: PipelineStepRunner;
  readonly now?: () => string;
}

/** Result returned by `runVerifyPipeline`. */
export interface RunVerifyPipelineResult {
  readonly ok: boolean;
  readonly stampPath: string | null;
  readonly stamp: VerifiedTreeStamp | null;
  readonly pipelineHash: string;
  readonly passedSteps: readonly string[];
  readonly failedStep?: string;
  readonly lockfileReport?: LockfileParityReport;
  readonly reason: string;
}

const defaultStepRunner: PipelineStepRunner = (command, cwd) => {
  try {
    const out = execFileSync('sh', ['-c', command], {
      cwd,
      encoding: 'utf8',
      stdio: [STDIO_MODE.IGNORE, STDIO_MODE.PIPE, STDIO_MODE.PIPE],
    });
    return { ok: true, exitCode: 0, output: out };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { ok: false, exitCode: 1, output: message };
  }
};

/** Executes `PipelineSpec` + offline lockfile parity and stamps `.build-once/verified-tree.json`. */
export const runVerifyPipeline = (options: RunVerifyPipelineOptions): RunVerifyPipelineResult => {
  const { rootDir } = options;
  const spec = options.spec ?? createDefaultPipelineSpec();
  const vcs = options.vcs ?? createGitVcsAdapter();
  const runStep = options.runStep ?? defaultStepRunner;
  const now = options.now ?? (() => new Date().toISOString());
  const pipelineHash = computePipelineHash(spec);

  if (spec.requireCleanTree && !vcs.isWorkingTreeClean(rootDir)) {
    return {
      ok: false,
      stampPath: null,
      stamp: null,
      pipelineHash,
      passedSteps: [],
      reason: 'working tree is dirty',
    };
  }

  let lockfileReport: LockfileParityReport | undefined;
  if (spec.requireLockfileParity) {
    lockfileReport = checkOfflineLockfileParity(rootDir);
    if (!lockfileReport.ok) {
      return {
        ok: false,
        stampPath: null,
        stamp: null,
        pipelineHash,
        passedSteps: [],
        lockfileReport,
        reason: `lockfile parity failed with ${lockfileReport.findings.length} finding(s)`,
      };
    }
  }

  const passedSteps: string[] = [];
  for (const step of spec.steps) {
    const outcome = runStep(step.command, rootDir);
    if (!outcome.ok && step.required) {
      return {
        ok: false,
        stampPath: null,
        stamp: null,
        pipelineHash,
        passedSteps,
        failedStep: step.id,
        ...(lockfileReport === undefined ? {} : { lockfileReport }),
        reason: `pipeline step "${step.id}" failed (exit ${outcome.exitCode})`,
      };
    }
    if (outcome.ok) passedSteps.push(step.id);
  }

  const treeSha = vcs.resolveTreeSha(rootDir);
  if (!treeSha) {
    return {
      ok: false,
      stampPath: null,
      stamp: null,
      pipelineHash,
      passedSteps,
      ...(lockfileReport === undefined ? {} : { lockfileReport }),
      reason: 'unable to resolve VCS tree digest',
    };
  }

  const stamp: VerifiedTreeStamp = {
    schemaVersion: '1.0',
    treeSha,
    headSha: vcs.resolveHeadSha(rootDir),
    vcsKind: vcs.kind,
    pipelineHash,
    verifiedAt: now(),
    passedSteps,
  };
  const stampPath = writeVerifiedTreeStamp(rootDir, stamp);

  return {
    ok: true,
    stampPath,
    stamp,
    pipelineHash,
    passedSteps,
    ...(lockfileReport === undefined ? {} : { lockfileReport }),
    reason: 'verified tree stamp written',
  };
};
