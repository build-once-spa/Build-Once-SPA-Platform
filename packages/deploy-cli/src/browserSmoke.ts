import { findSystemChromeExecutable, runWithSystemChromeCdp } from './browser/chromeCdpRunner.ts';
import { BROWSER_SMOKE_ENGINE } from './browser/constants.ts';
import { runWithPlaywright } from './browser/playwrightRunner.ts';
import { DEFAULT_SELECTOR_TIMEOUT_MS } from './browser/selectorPoll.ts';
import type {
  BrowserSmokeEngine, BrowserSmokeObservation, BrowserSmokeOptions,
  BrowserSmokeReport, BrowserSmokeRunner, ResolvedBrowserSmokeInput,
} from './browser/types.ts';
import type { VerificationCheckResult } from './verifyDeployment.ts';

export { findSystemChromeExecutable };
export type {
  BrowserSmokeEngine, BrowserSmokeObservation, BrowserSmokeOptions,
  BrowserSmokeReport, BrowserSmokeRunner, ResolvedBrowserSmokeInput,
};

const evaluateBrowserChecks = (
  observation: BrowserSmokeObservation,
  options: BrowserSmokeOptions,
): VerificationCheckResult[] => {
  const ignoreFavicon404 = options.ignoreFavicon404 !== false;
  const ignorePatterns = (options.ignoreUrlPatterns ?? [])
    .map((pattern) => pattern.trim())
    .filter((pattern) => pattern.length > 0);

  const failedResponses = observation.failedResponses.filter((r) => {
    if (ignoreFavicon404 && r.status === 404 && /\/favicon\.ico(?:$|\?)/i.test(r.url)) {
      return false;
    }

    return !ignorePatterns.some((pattern) => r.url.includes(pattern));
  });

  const hasText = observation.bodyText.trim().length > 0;
  const matchesExpectedText = options.expectText
    ? observation.bodyText.includes(options.expectText)
    : true;
  const domOk = hasText && observation.selectorFound && matchesExpectedText;

  let domDetail = `Rendered "${observation.title || 'SPA'}" at ${observation.finalUrl}`;
  if (!hasText) {
    domDetail = 'Rendered document body is empty (possible blank-screen boot failure)';
  } else if (!observation.selectorFound) {
    domDetail = `Expected selector "${options.expectSelector}" not found in rendered DOM`;
  } else if (!matchesExpectedText) {
    domDetail = `Expected text "${options.expectText}" not found in rendered DOM`;
  }

  return [
    {
      name: 'browser-console-errors',
      ok: observation.consoleErrors.length === 0,
      detail:
        observation.consoleErrors.length === 0
          ? `0 console errors (${observation.engine})`
          : `${observation.consoleErrors.length} console error(s): ${observation.consoleErrors.join(' | ')}`,
    },
    {
      name: 'browser-page-errors',
      ok: observation.pageErrors.length === 0,
      detail:
        observation.pageErrors.length === 0
          ? '0 uncaught page exceptions'
          : `${observation.pageErrors.length} uncaught exception(s): ${observation.pageErrors.join(' | ')}`,
    },
    {
      name: 'browser-network-errors',
      ok: failedResponses.length === 0,
      detail:
        failedResponses.length === 0
          ? '0 HTTP >=400 asset/document responses'
          : `${failedResponses.length} failed response(s): ${failedResponses.map((r) => `${r.status} ${r.url}`).join(', ')}`,
    },
    {
      name: 'browser-dom-render',
      ok: domOk,
      detail: domDetail,
    },
  ];
};

/**
 * Executes a headless Chromium smoke check against a deployed SPA view (or local edge
 * simulator) asserting zero browser console errors, zero uncaught exceptions, zero HTTP
 * >=400 asset failures, and expected rendered DOM output.
 *
 * Uses Playwright when installed (`playwright` / `playwright-core`) and automatically
 * falls back to system Chrome/Chromium over Chrome DevTools Protocol (zero npm deps).
 */
export const verifyBrowserSmoke = async (
  options: BrowserSmokeOptions,
): Promise<BrowserSmokeReport> => {
  const parsed = new URL(options.url);
  if (options.previewToken && !parsed.searchParams.has('preview_token')) {
    parsed.searchParams.set('preview_token', options.previewToken);
  }

  const selectorTimeoutMs =
    options.expectSelector !== undefined
      ? (options.selectorTimeoutMs ?? DEFAULT_SELECTOR_TIMEOUT_MS)
      : options.selectorTimeoutMs;

  const input: ResolvedBrowserSmokeInput = {
    targetUrl: parsed.toString(),
    ...(options.expectSelector !== undefined ? { expectSelector: options.expectSelector } : {}),
    timeoutMs: options.timeoutMs ?? 15000,
    settleMs: options.settleMs ?? 500,
    ...(selectorTimeoutMs !== undefined ? { selectorTimeoutMs } : {}),
  };

  const engineChoice = options.engine ?? BROWSER_SMOKE_ENGINE.AUTO;
  const observation = options.runner
    ? await options.runner(input)
    : engineChoice === BROWSER_SMOKE_ENGINE.PLAYWRIGHT
      ? await runWithPlaywright(input)
      : engineChoice === BROWSER_SMOKE_ENGINE.CHROME
        ? await runWithSystemChromeCdp(input)
        : ((await runWithPlaywright(input)) ?? (await runWithSystemChromeCdp(input)));

  if (!observation) {
    return {
      ok: false,
      engine: 'unavailable',
      checks: [
        {
          name: 'browser-engine',
          ok: false,
          detail:
            'No headless browser engine found. Install "playwright" / "playwright-core" or set CHROME_PATH to a Chrome/Chromium binary.',
        },
      ],
    };
  }

  const checks = evaluateBrowserChecks(observation, options);
  return {
    ok: checks.every((c) => c.ok),
    engine: observation.engine,
    finalUrl: observation.finalUrl,
    checks,
  };
};
