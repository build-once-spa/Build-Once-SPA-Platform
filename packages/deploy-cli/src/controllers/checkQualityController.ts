import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { createSuccessfulResponse } from '../constants/responses.ts';
import type { CliCommandEventWithDeps, CliResponseEnvelope } from '../types/dependencies.ts';
import { DEPLOY_CLI_FLAGS, getOptionalFlag } from './flagUtils.ts';

export const checkQualityController = async (
  event: CliCommandEventWithDeps,
): Promise<CliResponseEnvelope> => {
  const root = getOptionalFlag(event.flags, DEPLOY_CLI_FLAGS.ROOT) ?? event.cwd;
  const result = await event.dependencies.checkRepoQualityContract(root);
  if (!result.ok) {
    return {
      statusCode: HTTP_STATUS.UNPROCESSABLE_ENTITY,
      ok: false,
      body: {
        code: HTTP_STATUS.UNPROCESSABLE_ENTITY,
        type: 'Quality Contract Failed',
        message: 'Repository quality contract validation failed.',
        data: result,
      },
    };
  }

  return createSuccessfulResponse('Quality contract verified', result, HTTP_STATUS.OK);
};
