import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { createFailedResponse, createSuccessfulResponse } from '../constants/responses.ts';
import type { CliCommandEventWithDeps, CliResponseEnvelope } from '../types/dependencies.ts';
import { getOptionalFlag, getRequiredFlag } from './flagUtils.ts';

export const stampController = async (
  event: CliCommandEventWithDeps,
): Promise<CliResponseEnvelope> => {
  const distDir = getRequiredFlag(event.flags, 'dist');
  const commitSha = getRequiredFlag(event.flags, 'sha');
  const ref = getRequiredFlag(event.flags, 'ref');
  if (!distDir || !commitSha || !ref) {
    return createFailedResponse(
      'Invalid Request',
      'stamp requires --dist, --sha, and --ref flags.',
      HTTP_STATUS.BAD_REQUEST,
    );
  }

  const releaseId = getOptionalFlag(event.flags, 'release-id');
  const appName = getOptionalFlag(event.flags, 'app-name');
  const result = await event.dependencies.stampVersionManifest(distDir, {
    commitSha,
    ref,
    ...(releaseId !== undefined ? { releaseId } : {}),
    ...(appName !== undefined ? { appName } : {}),
  });

  return createSuccessfulResponse('Version manifest stamped', result, HTTP_STATUS.CREATED);
};
