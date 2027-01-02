import fs from 'node:fs/promises';
import path from 'node:path';
import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { RELEASE_CHANNEL_ERROR_CODE } from '../config/releaseChannelEnums.ts';
import { createFailedResponse, createSuccessfulResponse } from '../constants/responses.ts';
import {
  ReleaseChannelConfigError,
  emitChannelManifests,
} from '../releaseChannels.ts';
import type { CliCommandEventWithDeps, CliResponseEnvelope } from '../types/dependencies.ts';
import { DEPLOY_CLI_FLAGS, getOptionalFlag } from './flagUtils.ts';

const readOverlayConfigInput = async (
  cwd: string,
  configFlag: string | undefined,
  jsonFlag: string | boolean | undefined,
): Promise<unknown> => {
  if (typeof jsonFlag === 'string') {
    return JSON.parse(jsonFlag);
  }
  if (configFlag !== undefined) {
    const raw = await fs.readFile(path.resolve(cwd, configFlag), 'utf8');
    return JSON.parse(raw);
  }
  throw new ReleaseChannelConfigError(
    RELEASE_CHANNEL_ERROR_CODE.INVALID_SCHEMA,
    'release-channels requires --config <path> (or --file <path>) or inline JSON.',
  );
};

const resolveLockfilePath = async (
  cwd: string,
  explicitLockfile: string | undefined,
  explicitFingerprint: string | undefined,
): Promise<string | undefined> => {
  if (explicitFingerprint !== undefined) return undefined;
  if (explicitLockfile !== undefined) return path.resolve(cwd, explicitLockfile);

  const defaultLockfile = path.join(cwd, 'package-lock.json');
  try {
    await fs.access(defaultLockfile);
    return defaultLockfile;
  } catch {
    throw new ReleaseChannelConfigError(
      RELEASE_CHANNEL_ERROR_CODE.LOCKFILE_ERROR,
      'No lockfile found. Pass --lockfile <path> or --lockfile-fingerprint <sha256>.',
    );
  }
};

/**
 * CLI controller for `build-once-spa release-channels [options]`.
 */
export const releaseChannelsController = async (
  event: CliCommandEventWithDeps,
): Promise<CliResponseEnvelope> => {
  try {
    const configFlag = getOptionalFlag(event.flags, DEPLOY_CLI_FLAGS.CONFIG) ?? getOptionalFlag(event.flags, 'file');
    const jsonFlag = event.flags[DEPLOY_CLI_FLAGS.JSON];
    const channelFlag = getOptionalFlag(event.flags, DEPLOY_CLI_FLAGS.CHANNEL);

    const envFlag = getOptionalFlag(event.flags, 'env');
    const outDirFlag = getOptionalFlag(event.flags, 'out-dir');
    const dryRun = event.flags[DEPLOY_CLI_FLAGS.DRY_RUN] === true;

    const rawConfig = await readOverlayConfigInput(event.cwd, configFlag, jsonFlag);
    const lockfileFingerprint = getOptionalFlag(event.flags, 'lockfile-fingerprint');
    const lockfilePath = await resolveLockfilePath(
      event.cwd,
      getOptionalFlag(event.flags, 'lockfile'),
      lockfileFingerprint,
    );

    const outputDir = path.resolve(event.cwd, outDirFlag ?? path.join('dist', 'release-channels'));
    const result = await emitChannelManifests(rawConfig, outputDir, {
      ...(envFlag !== undefined ? { env: envFlag } : {}),
      ...(channelFlag !== undefined ? { channels: [channelFlag] } : {}),
      ...(lockfilePath !== undefined ? { lockfilePath } : {}),
      ...(lockfileFingerprint !== undefined ? { lockfileFingerprint } : {}),
      dryRun,
    });

    const response = createSuccessfulResponse('Release-channel manifests resolved', result, HTTP_STATUS.OK);
    if (jsonFlag === true) {
      return { ...response, rawText: JSON.stringify(result, null, 2) };
    }
    return response;
  } catch (err) {
    const cause = err instanceof Error ? err.cause : undefined;
    if (err instanceof ReleaseChannelConfigError) {
      return createFailedResponse(err.code, err.message, HTTP_STATUS.BAD_REQUEST, cause);
    }
    const message = err instanceof Error ? err.message : String(err);
    return createFailedResponse('ReleaseChannelError', message, HTTP_STATUS.BAD_REQUEST, cause);
  }
};
