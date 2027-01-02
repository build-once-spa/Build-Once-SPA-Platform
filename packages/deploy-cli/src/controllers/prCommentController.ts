import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { createFailedResponse, createSuccessfulResponse } from '../constants/responses.ts';
import type { CliCommandEventWithDeps, CliResponseEnvelope } from '../types/dependencies.ts';
import { getRequiredFlag } from './flagUtils.ts';

export const prCommentController = async (
  event: CliCommandEventWithDeps,
): Promise<CliResponseEnvelope> => {
  const previewUrl = getRequiredFlag(event.flags, 'preview-url');
  const manifestUrl = getRequiredFlag(event.flags, 'manifest-url');
  const commitSha = getRequiredFlag(event.flags, 'sha');
  if (!previewUrl || !manifestUrl || !commitSha) {
    return createFailedResponse(
      'Invalid Request',
      'pr-comment requires --preview-url, --manifest-url, and --sha flags.',
      HTTP_STATUS.BAD_REQUEST,
    );
  }

  const retentionDays =
    typeof event.flags['retention-days'] === 'string'
      ? Number(event.flags['retention-days'])
      : undefined;
  const markdown = event.dependencies.renderPrPreviewComment({
    previewUrl,
    manifestUrl,
    commitSha,
    ...(retentionDays !== undefined ? { retentionDays } : {}),
    ...(event.flags['verified'] === true ? { verified: true } : {}),
  });

  return {
    ...createSuccessfulResponse('PR preview comment rendered', markdown, HTTP_STATUS.OK),
    rawText: markdown,
  };
};
