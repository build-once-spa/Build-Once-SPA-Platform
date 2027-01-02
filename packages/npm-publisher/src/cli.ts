import path from 'node:path';
import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { handleApiSurfaceCliCommand } from './apiSurface/cliHandler.ts';
import { runWorkspaceBoundaryLint } from './boundaryLint/runBoundaryLint.ts';
import {
  buildCliHelpResponse,
  buildCliRegistryOptions,
  getCliFlagString,
  parseCliFlags,
} from './cliArgs.ts';
import type { ApiSurfaceErrorCode } from './config/apiSurfaceEnums.ts';
import { PUBLISH_CLI_COMMAND, PUBLISH_CLI_RESPONSE_TYPE, type PublishCliResponseType } from './config/cliEnums.ts';
import type { PublishPolicyErrorCode } from './config/policyEnums.ts';
import { PublishPolicyError } from './policy/profile.ts';
import { executePublishPlan } from './publishExecutor.ts';
import { buildPublishPlan } from './publishPlanner.ts';
import { createRegistryConfig, renderNpmrc } from './registryConfig.ts';
import type { CommandRunner, FetchLike } from './types.ts';

/** Union of all structured CLI envelope `type` discriminants. */
export type PublishCliEnvelopeType =
  | PublishCliResponseType
  | PublishPolicyErrorCode
  | ApiSurfaceErrorCode;

/** Structured JSON status body returned inside every npm-publisher CLI envelope. */
export interface PublishCliEnvelopeBody {
  readonly code: number;
  readonly type: PublishCliEnvelopeType;
  readonly message: string;
  readonly data?: unknown;
}

/** Uniform CLI command result carrying success state, structured payload, and optional text output. */
export interface PublishCliResponse {
  readonly ok: boolean;
  readonly body: PublishCliEnvelopeBody;
  readonly rawText?: string;
}

export const dispatchPublishCliCommand = async (
  argv: ReadonlyArray<string>,
  context: { cwd?: string; fetchImpl?: FetchLike; runner?: CommandRunner } = {},
): Promise<PublishCliResponse> => {
  const command = argv[0] || PUBLISH_CLI_COMMAND.HELP;
  const flags = parseCliFlags(argv.slice(1));
  const cwd = context.cwd ?? process.cwd();
  const registryOpts = buildCliRegistryOptions(flags);

  if (command === PUBLISH_CLI_COMMAND.RENDER_NPMRC) {
    const npmrc = renderNpmrc(createRegistryConfig(registryOpts));
    return {
      ok: true,
      rawText: npmrc,
      body: {
        code: HTTP_STATUS.OK,
        type: PUBLISH_CLI_RESPONSE_TYPE.NPMRC_RENDERED,
        message: 'Rendered .npmrc',
        data: { npmrc },
      },
    };
  }

  if (command === PUBLISH_CLI_COMMAND.API_DIFF || command === PUBLISH_CLI_COMMAND.CHECK_SEMVER) {
    return handleApiSurfaceCliCommand(command, flags, cwd);
  }

  if (command === PUBLISH_CLI_COMMAND.BOUNDARY_LINT) {
    const packagesDir = path.resolve(cwd, getCliFlagString(flags, 'packages-dir') || '.');
    const cacheDir = getCliFlagString(flags, 'cache');
    const report = await runWorkspaceBoundaryLint(packagesDir, {
      auditTarball: !Boolean(flags['no-tarball']),
      allowSourceMaps: Boolean(flags['allow-source-maps']),
      ...(cacheDir !== undefined ? { cacheDir } : {}),
      ...(context.runner !== undefined ? { runner: context.runner } : {}),
    });

    return {
      ok: report.ok,
      body: {
        code: report.ok ? HTTP_STATUS.OK : HTTP_STATUS.UNPROCESSABLE_ENTITY,
        type: report.ok ? PUBLISH_CLI_RESPONSE_TYPE.BOUNDARY_LINT_PASSED : PUBLISH_CLI_RESPONSE_TYPE.BOUNDARY_LINT_FAILED,
        message: report.ok ? 'Package boundary & tarball audit passed' : 'One or more packages failed boundary/tarball lint',
        data: report,
      },
    };
  }

  if (command === PUBLISH_CLI_COMMAND.PLAN || command === PUBLISH_CLI_COMMAND.PUBLISH) {
    const packagesDir = path.resolve(cwd, getCliFlagString(flags, 'packages-dir') || '.');
    const cacheDir = getCliFlagString(flags, 'cache');
    const dryRun = Boolean(flags['dry-run']);
    const profile = getCliFlagString(flags, 'profile');
    const channel = getCliFlagString(flags, 'channel');
    const prereleaseId = getCliFlagString(flags, 'prerelease-id');

    try {
      const plan = await buildPublishPlan({
        ...registryOpts,
        packagesDir,
        dryRun,
        skipRegistryCheck: Boolean(flags['skip-registry-check']),
        ...(Boolean(flags['boundary-lint']) ? { boundaryLint: true } : {}),
        ...(cacheDir !== undefined ? { cacheDir } : {}),
        ...(context.runner !== undefined ? { runner: context.runner } : {}),
        ...(context.fetchImpl !== undefined ? { fetchImpl: context.fetchImpl } : {}),
        ...(profile !== undefined ? { profile } : {}),
        ...(channel !== undefined ? { channel } : {}),
        ...(prereleaseId !== undefined ? { prereleaseId } : {}),
        ...(flags['force-latest'] || flags['force'] ? { forceLatestTag: true } : {}),
        ...(flags['require-signature'] ? { requireSignature: true } : {}),
      });

      if (command === PUBLISH_CLI_COMMAND.PLAN) {
        return {
          ok: plan.ok, body: {
            code: plan.ok ? HTTP_STATUS.OK : HTTP_STATUS.UNPROCESSABLE_ENTITY,
            type: plan.ok ? PUBLISH_CLI_RESPONSE_TYPE.PUBLISH_PLAN_READY : PUBLISH_CLI_RESPONSE_TYPE.PUBLISH_PLAN_INVALID,
            message: plan.ok ? 'Publish plan validated' : 'One or more packages failed validation',
            data: plan,
          }
        };
      }

      const report = await executePublishPlan(plan, { dryRun, ...(context.runner !== undefined ? { runner: context.runner } : {}) });
      return {
        ok: report.ok, body: {
          code: report.ok ? HTTP_STATUS.OK : HTTP_STATUS.INTERNAL_SERVER_ERROR,
          type: report.ok ? PUBLISH_CLI_RESPONSE_TYPE.PUBLISH_COMPLETED : PUBLISH_CLI_RESPONSE_TYPE.PUBLISH_FAILED,
          message: report.ok ? 'Publish completed' : 'Publish execution failed',
          data: report,
        }
      };
    } catch (err) {
      if (err instanceof PublishPolicyError) {
        return {
          ok: false, body: {
            code: HTTP_STATUS.UNPROCESSABLE_ENTITY,
            type: err.code,
            message: err.message,
            data: err.details,
          }
        };
      }
      throw err;
    }
  }

  return buildCliHelpResponse(command);
};
