import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import fs from 'node:fs';
import path from 'node:path';
import { createChangeSubmissionPort, type ChangeSubmissionInput, type ChangeSubmissionPort } from '#changeset/changeSubmissionPort.ts';
import { createLocalGitChangesetAdapter } from '#changeset/localGitChangesetAdapter.ts';
import { computePipelineHash, createDefaultPipelineSpec } from '#pipeline/pipelineSpec.ts';
import { runVerifyPipeline } from '#pipeline/runVerifyPipeline.ts';
import type { PipelineSpec } from '#pipeline/types.ts';
import { verifyTreeStamp } from '#pipeline/verifiedTreeStamp.ts';
import { createGitVcsAdapter } from '#vcs/gitVcsAdapter.ts';
import type { VcsPort } from '#vcs/types.ts';
import { getCsvFlag, getOptionalFlag } from '#cli/core/flagUtils.ts';
import { createGovFailure, createGovSuccess } from '#cli/core/responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from '#cli/core/types.ts';

interface VerifyAndGateDeps {
  readonly vcs?: VcsPort;
  readonly changeSubmissionPort?: ChangeSubmissionPort;
  readonly runVerify?: typeof runVerifyPipeline;
}

const readPreSubmitInput = async (event: GovernanceCliEvent, rootDir: string): Promise<ChangeSubmissionInput> => {
  const bodyFile = getOptionalFlag(event.flags, 'body-file');
  const body = bodyFile
    ? fs.readFileSync(path.resolve(rootDir, bodyFile), 'utf8')
    : (getOptionalFlag(event.flags, 'body') ?? '');
  const title = getOptionalFlag(event.flags, 'title') ?? '';
  const labels = getCsvFlag(event.flags, 'labels') ?? [];

  const author = getOptionalFlag(event.flags, 'author');
  const headBranch = getOptionalFlag(event.flags, 'head-branch');
  const baseRef = getOptionalFlag(event.flags, 'base');

  const baseInput = baseRef
    ? await createLocalGitChangesetAdapter({
      cwd: rootDir,
      title,
      body,
      labels,
    }).getChangeset({ provider: 'local-git', baseRef })
    : undefined;

  return {
    ...(baseInput ?? {}),
    title: title || baseInput?.title || '',
    body: body || baseInput?.body || '',
    labels: labels.length > 0 ? labels : (baseInput?.labels ?? []),
    ...(author === undefined ? {} : { author }),
    ...(headBranch === undefined ? {} : { headBranch }),
    ...(event.flags['skip-publish-safety'] ? {} : { rootDir }),
  };
};

const handlePrePushGate = (event: GovernanceCliEvent, vcs: VcsPort): GovernanceCliResponse => {
  const rootDir = getOptionalFlag(event.flags, 'root') ?? event.cwd;
  const ref = getOptionalFlag(event.flags, 'ref');
  const protectedRefs = getCsvFlag(event.flags, 'protected-refs');
  const compact = Boolean(event.flags['compact']);

  if (vcs.isProtectedRef(rootDir, ref, protectedRefs)) {
    const branch = ref ?? vcs.resolveBranch(rootDir) ?? 'protected';
    const rawText = compact ? `FAIL gate pre-push: protected ref "${branch}" blocked` : undefined;
    return createGovFailure('Protected Ref Blocked', `Direct push to protected ref "${branch}" is blocked.`, HTTP_STATUS.UNPROCESSABLE_ENTITY, { branch }, rawText);
  }

  const pipelineHash = computePipelineHash(createDefaultPipelineSpec());
  const check = verifyTreeStamp(rootDir, vcs, pipelineHash);
  const rawText = compact ? (check.ok ? 'PASS gate pre-push' : `FAIL gate pre-push: ${check.reason}`) : undefined;

  if (!check.ok) {
    return createGovFailure('Verification Stamp Failed', check.reason, HTTP_STATUS.UNPROCESSABLE_ENTITY, check, rawText);
  }
  return createGovSuccess('Pre-push gate passed', check, HTTP_STATUS.OK, rawText);
};

const handlePreSubmitGate = async (
  event: GovernanceCliEvent,
  port: ChangeSubmissionPort,
): Promise<GovernanceCliResponse> => {
  const rootDir = getOptionalFlag(event.flags, 'root') ?? event.cwd;
  const loaded = await event.services.loadGovernanceConfig(rootDir, getOptionalFlag(event.flags, 'config'));
  const input = await readPreSubmitInput(event, rootDir);
  const result = await port.validateSubmission(input, loaded.config.changesetPolicy);
  const compact = Boolean(event.flags['compact']);
  const rawText = compact
    ? (result.ok ? 'PASS gate pre-submit' : `FAIL gate pre-submit: ${result.errors.join('; ')}`)
    : undefined;

  if (!result.ok) {
    return createGovFailure('Pre-Submit Gate Failed', result.errors.join('; '), HTTP_STATUS.UNPROCESSABLE_ENTITY, result, rawText);
  }
  return createGovSuccess('Pre-submit gate passed', result, HTTP_STATUS.OK, rawText);
};

/** Builds CLI command handlers for `verify` and `gate <pre-push|pre-submit>`. */
export const createVerifyAndGateHandlers = (
  deps: VerifyAndGateDeps = {},
): Readonly<Record<string, (e: GovernanceCliEvent) => Promise<GovernanceCliResponse>>> => ({
  verify: async (event) => {
    const rootDir = getOptionalFlag(event.flags, 'root') ?? event.cwd;
    const name = getOptionalFlag(event.flags, 'name');
    const baseSpec = createDefaultPipelineSpec(name ? { name } : {});

    const spec: PipelineSpec = {
      ...baseSpec,
      requireCleanTree: event.flags['no-clean-tree'] ? false : baseSpec.requireCleanTree,
      requireLockfileParity: event.flags['no-lockfile-parity'] ? false : baseSpec.requireLockfileParity,
    };

    const result = (deps.runVerify ?? runVerifyPipeline)({
      rootDir,
      spec,
      ...(deps.vcs ? { vcs: deps.vcs } : {}),
    });

    const compact = Boolean(event.flags['compact']);
    const rawText = compact ? (result.ok ? `PASS verify: ${result.passedSteps.length} step(s)` : `FAIL verify: ${result.reason}`) : undefined;

    return result.ok
      ? createGovSuccess('Verification pipeline passed', result, HTTP_STATUS.OK, rawText)
      : createGovFailure('Verification Pipeline Failed', result.reason, HTTP_STATUS.UNPROCESSABLE_ENTITY, result, rawText);
  },
  gate: async (event) => {
    const sub = event.args?.[0];
    if (sub === 'pre-push') return handlePrePushGate(event, deps.vcs ?? createGitVcsAdapter());
    if (sub === 'pre-submit') return handlePreSubmitGate(event, deps.changeSubmissionPort ?? createChangeSubmissionPort());
    return createGovFailure('Invalid Usage', 'Usage: build-once-gov gate <pre-push|pre-submit> [options]', HTTP_STATUS.BAD_REQUEST);
  },
});
