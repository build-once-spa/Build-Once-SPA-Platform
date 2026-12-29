import { createSuccessfulResponse } from '../constants/responses.ts';
import type { CliCommandEventWithDeps, CliResponseEnvelope } from '../types/dependencies.ts';
import { getOptionalFlag } from './flagUtils.ts';

export const checkQualityController = async (
  event: CliCommandEventWithDeps,
): Promise<CliResponseEnvelope> => {
  const root = getOptionalFlag(event.flags, 'root') ?? event.cwd;
  const result = await event.dependencies.checkRepoQualityContract(root);
  if (!result.ok) {
    return {
      statusCode: 422,
      ok: false,
      body: {
        code: 422,
        type: 'Quality Contract Failed',
        message: 'Repository quality contract validation failed.',
        data: result,
      },
    };
  }

  return createSuccessfulResponse('Quality contract verified', result, 200);
};
