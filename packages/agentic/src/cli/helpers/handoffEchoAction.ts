import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { verifyContextEcho } from '#agentic/handoff/multiToolHandoff';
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
        type: 'USAGE_ERROR',
        message: '--verify-echo requires --expected-digest <12-char-hex>.',
      },
    };
  }

  const check = verifyContextEcho(verifyEcho, expectedDigest);
  const rawText = json ? undefined : (compact ? `${check.ok ? 'PASS' : 'FAIL'} ${check.message}` : check.message);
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
      type: 'OK',
      message: check.message,
      data: check,
    },
  };
};
