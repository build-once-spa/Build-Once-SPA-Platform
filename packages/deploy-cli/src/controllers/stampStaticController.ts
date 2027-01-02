import path from 'node:path';
import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { createFailedResponse, createSuccessfulResponse } from '../constants/responses.ts';
import type { CliCommandEventWithDeps, CliResponseEnvelope } from '../types/dependencies.ts';

const readStringFlag = (flags: CliCommandEventWithDeps['flags'], key: string): string | undefined => {
  const value = flags[key];
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
};

/**
 * CLI controller for `build-once-spa stamp-static --dist <dir> --platform <id> [--base-path <path>]`.
 */
export const stampStaticController = async (
  event: CliCommandEventWithDeps,
): Promise<CliResponseEnvelope> => {
  const distFlag = readStringFlag(event.flags, 'dist');
  if (!distFlag) {
    return createFailedResponse('ValidationError', 'stamp-static requires --dist <dir>.', HTTP_STATUS.BAD_REQUEST);
  }

  const platform = readStringFlag(event.flags, 'platform') ?? 's3-cloudfront';
  const basePath = readStringFlag(event.flags, 'base-path') ?? '/';
  const indexFile = readStringFlag(event.flags, 'index-file') ?? 'index.html';
  const siteId = readStringFlag(event.flags, 'site');
  const projectId = readStringFlag(event.flags, 'project');

  try {
    const result = await event.dependencies.stampStaticHost({
      distDir: path.resolve(event.cwd, distFlag),
      platform,
      basePath,
      indexFile,
      ...(siteId ? { siteId } : {}),
      ...(projectId ? { projectId } : {}),
    });
    return createSuccessfulResponse(`Stamped ${result.platform} static bundle`, result);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return createFailedResponse('StampStaticError', message, HTTP_STATUS.BAD_REQUEST, err instanceof Error ? err.cause : undefined);
  }
};
