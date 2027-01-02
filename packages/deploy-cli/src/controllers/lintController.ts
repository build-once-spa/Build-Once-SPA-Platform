import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { createSuccessfulResponse } from '../constants/responses.ts';
import type { CliCommandEventWithDeps, CliResponseEnvelope } from '../types/dependencies.ts';
import { DEPLOY_CLI_FLAGS, getOptionalFlag } from './flagUtils.ts';

export const lintController = async (
  event: CliCommandEventWithDeps,
): Promise<CliResponseEnvelope> => {
  const rootDir = getOptionalFlag(event.flags, DEPLOY_CLI_FLAGS.ROOT) ?? event.cwd;
  const noFrameworks = Boolean(event.flags['no-frameworks']);
  const report = await event.dependencies.runRfcLint({ rootDir, noFrameworks });

  if (!report.ok) {
    return {
      statusCode: HTTP_STATUS.UNPROCESSABLE_ENTITY,
      ok: false,
      body: {
        code: HTTP_STATUS.UNPROCESSABLE_ENTITY,
        type: 'RFC Lint Failed',
        message: `RFC-001 AST lint failed (${report.violations.length} violations).`,
        data: report,
      },
    };
  }

  return createSuccessfulResponse('RFC-001 AST lint passed', report, HTTP_STATUS.OK);
};
