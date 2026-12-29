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
      statusCode: 400,
      ok: false,
      exitCode: 2,
      body: { code: 400, type: 'USAGE_ERROR', message: '--verify-echo requires --expected-digest <12-char-hex>.' },
    };
  }

  const check = verifyContextEcho(verifyEcho, expectedDigest);
  const rawText = json ? undefined : (compact ? `${check.ok ? 'PASS' : 'FAIL'} ${check.message}` : check.message);
  if (!check.ok) {
    return {
      statusCode: 422,
      ok: false,
      exitCode: 1,
      ...(rawText === undefined ? {} : { rawText }),
      body: { code: 422, type: 'CONTEXT_ECHO_MISMATCH', message: check.message, data: check },
    };
  }

  return {
    statusCode: 200,
    ok: true,
    ...(rawText === undefined ? {} : { rawText }),
    body: { code: 200, type: 'OK', message: check.message, data: check },
  };
};
