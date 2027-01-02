import { CHECK_STATUS } from '@build-once-spa/contracts/governance';
import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { verifyContextEcho } from '#agentic/handoff/multiToolHandoff';
import { CLI_RESPONSE_TYPES } from '../contextControllerHelpers.ts';
import type { AgenticCliResponse } from '../types.ts';

export const handleHandoffVerifyEcho = (
  verifyEcho: string,
  expectedDigest: string | undefined,
  json: boolean,
  compact: boolean,
): AgenticCliResponse => {
  if (!expectedDigest) {
    return {
      statusCode: HTTP_STATUS.BAD_REQUEST,
      ok: false,
      exitCode: 2,
      body: {
        code: HTTP_STATUS.BAD_REQUEST,
        type: CLI_RESPONSE_TYPES.USAGE_ERROR,
        message: '--verify-echo requires --expected-digest <12-char-hex>.',
      },
    };
  }

  const check = verifyContextEcho(verifyEcho, expectedDigest);
  const rawText = json ? undefined : (compact ? `${check.ok ? CHECK_STATUS.PASS : CHECK_STATUS.FAIL} ${check.message}` : check.message);
  if (!check.ok) {
    return {
      statusCode: HTTP_STATUS.UNPROCESSABLE_ENTITY,
      ok: false,
      exitCode: 1,
      ...(rawText === undefined ? {} : { rawText }),
      body: {
        code: HTTP_STATUS.UNPROCESSABLE_ENTITY,
        type: 'CONTEXT_ECHO_MISMATCH',
        message: check.message,
        data: check,
      },
    };
  }

  return {
    statusCode: HTTP_STATUS.OK,
    ok: true,
    ...(rawText === undefined ? {} : { rawText }),
    body: {
      code: HTTP_STATUS.OK,
      type: CLI_RESPONSE_TYPES.OK,
      message: check.message,
      data: check,
    },
  };
};
