import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { BROWSER_SMOKE_ENGINE } from '../browser/constants.ts';
import type { BrowserSmokeEngine } from '../browserSmoke.ts';
import { createFailedResponse, createSuccessfulResponse } from '../constants/responses.ts';
import type { CliCommandEventWithDeps, CliResponseEnvelope } from '../types/dependencies.ts';
import { MAX_VERIFY_RETRY_ATTEMPTS } from '../verify/manifestRetry.ts';
import { VERIFY_PLATFORMS } from '../verify/platforms.ts';
import type { VerifyPlatform } from '../verify/types.ts';
import { getOptionalFlag, getRequiredFlag } from './flagUtils.ts';

const isVerifyPlatform = (value: string): value is VerifyPlatform => {
  return VERIFY_PLATFORMS.some((platform) => platform === value);
};

const parseBrowserEngine = (raw: string | undefined): BrowserSmokeEngine | null => {
  if (raw === undefined || raw === BROWSER_SMOKE_ENGINE.AUTO) return BROWSER_SMOKE_ENGINE.AUTO;
  if (raw === BROWSER_SMOKE_ENGINE.PLAYWRIGHT || raw === BROWSER_SMOKE_ENGINE.CHROME) return raw;
  return null;
};

const parseBoundedIntFlag = (
  raw: string | undefined,
  flagName: string,
  min: number,
  max?: number,
): { ok: true; value: number | undefined } | { ok: false; message: string } => {
  if (raw === undefined) return { ok: true, value: undefined };

  if (!/^\d+$/.test(raw)) {
    return {
      ok: false,
      message: `${flagName} must be an integer${max !== undefined ? ` between ${min} and ${max}` : ` >= ${min}`}.`,
    };
  }

  const parsed = Number(raw);
  if (!Number.isSafeInteger(parsed) || parsed < min || (max !== undefined && parsed > max)) {
    return {
      ok: false,
      message: `${flagName} must be an integer${max !== undefined ? ` between ${min} and ${max}` : ` >= ${min}`}.`,
    };
  }

  return { ok: true, value: parsed };
};

export const verifyController = async (
  event: CliCommandEventWithDeps,
): Promise<CliResponseEnvelope> => {
  const url = getRequiredFlag(event.flags, 'url');
  if (!url) {
    return createFailedResponse('Invalid Request', 'verify requires --url flag.', HTTP_STATUS.BAD_REQUEST);
  }

  const platformFlag = getOptionalFlag(event.flags, 'platform');
  let platform: VerifyPlatform | undefined;

  if (platformFlag !== undefined) {
    if (!isVerifyPlatform(platformFlag)) {
      return createFailedResponse(
        'Invalid Request',
        `Invalid --platform "${platformFlag}". Expected one of: ${VERIFY_PLATFORMS.join(', ')}.`,
        HTTP_STATUS.BAD_REQUEST,
      );
    }
    platform = platformFlag;
  }

  const attemptsParsed = parseBoundedIntFlag(
    getOptionalFlag(event.flags, 'retry-attempts'),
    '--retry-attempts',
    1,
    MAX_VERIFY_RETRY_ATTEMPTS,
  );
  if (!attemptsParsed.ok) {
    return createFailedResponse('Invalid Request', attemptsParsed.message, HTTP_STATUS.BAD_REQUEST);
  }

  const delayParsed = parseBoundedIntFlag(
    getOptionalFlag(event.flags, 'retry-delay-ms'),
    '--retry-delay-ms',
    0,
  );
  if (!delayParsed.ok) {
    return createFailedResponse('Invalid Request', delayParsed.message, HTTP_STATUS.BAD_REQUEST);
  }

  const ignoreUrlPatternRaw = getOptionalFlag(event.flags, 'ignore-url-pattern');
  const ignoreUrlPatterns = ignoreUrlPatternRaw
    ? ignoreUrlPatternRaw.split(',').map((pattern) => pattern.trim()).filter((pattern) => pattern.length > 0)
    : undefined;

  const rawEngine = getOptionalFlag(event.flags, 'browser-engine');
  const browserEngine = parseBrowserEngine(rawEngine);
  if (event.flags['browser'] && browserEngine === null) {
    return createFailedResponse('Invalid Request', `Invalid --browser-engine "${rawEngine}". Expected one of: auto, playwright, chrome.`, HTTP_STATUS.BAD_REQUEST);
  }

  const expectSelector = getOptionalFlag(event.flags, 'expect-selector');
  const expectText = getOptionalFlag(event.flags, 'expect-text');
  const browserSmoke = event.flags['browser']
    ? {
      engine: browserEngine ?? 'auto',
      ...(expectSelector !== undefined ? { expectSelector } : {}),
      ...(expectText !== undefined ? { expectText } : {}),
      ...(ignoreUrlPatterns && ignoreUrlPatterns.length > 0 ? { ignoreUrlPatterns } : {}),
    }
    : undefined;

  const expectedSha = getOptionalFlag(event.flags, 'expected-sha');
  const deepLinkPath = getOptionalFlag(event.flags, 'deep-link');
  const previewToken = getOptionalFlag(event.flags, 'preview-token');

  const report = await event.dependencies.verifyLiveDeployment({
    url,
    ...(platform !== undefined ? { platform } : {}),
    ...(expectedSha !== undefined ? { expectedSha } : {}),
    ...(deepLinkPath !== undefined ? { deepLinkPath } : {}),
    ...(previewToken !== undefined ? { previewToken } : {}),
    ...(attemptsParsed.value !== undefined ? { retryAttempts: attemptsParsed.value } : {}),
    ...(delayParsed.value !== undefined ? { retryDelayMs: delayParsed.value } : {}),
    ...(browserSmoke !== undefined ? { browserSmoke } : {}),
  });

  if (!report.ok) {
    return {
      statusCode: HTTP_STATUS.UNPROCESSABLE_ENTITY,
      ok: false,
      body: {
        code: HTTP_STATUS.UNPROCESSABLE_ENTITY,
        type: 'Verification Failed',
        message: 'One or more deployment verification checks failed.',
        data: report,
      },
    };
  }

  return createSuccessfulResponse('Deployment verification succeeded', report, HTTP_STATUS.OK);
};
