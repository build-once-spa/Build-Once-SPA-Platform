import type { VerificationCheckResult } from '../verifyDeployment.ts';
import type { BROWSER_SMOKE_ENGINE } from './constants.ts';

export type BrowserSmokeEngine = (typeof BROWSER_SMOKE_ENGINE)[keyof typeof BROWSER_SMOKE_ENGINE];

/** Captured DOM, console, exception, and failed-network telemetry from a headless browser run. */
export interface BrowserSmokeObservation {
  engine: 'playwright' | 'chrome' | 'custom';
  finalUrl: string;
  title: string;
  bodyText: string;
  selectorFound: boolean;
  consoleErrors: string[];
  pageErrors: string[];
  failedResponses: Array<{ url: string; status: number }>;
}

/** Normalized smoke-probe inputs passed into Playwright or Chrome CDP browser runners. */
export interface ResolvedBrowserSmokeInput {
  targetUrl: string;
  expectSelector?: string;
  timeoutMs: number;
  settleMs: number;
  selectorTimeoutMs?: number;
}

export type BrowserSmokeRunner = (
  options: ResolvedBrowserSmokeInput,
) => Promise<BrowserSmokeObservation>;

/** Caller-facing configuration for live headless Chromium verification of a deployed SPA route. */
export interface BrowserSmokeOptions {
  /** Target URL to load in headless Chromium (e.g. a hard-refreshed PR preview deep link). */
  url: string;
  /** Optional preview token to append for one-time `?preview_token` cookie bootstrap. */
  previewToken?: string;
  /** Optional CSS selector asserted to exist after render. */
  expectSelector?: string;
  /** Optional substring asserted to appear in rendered `document.body.innerText`. */
  expectText?: string;
  /** Engine selection: `'auto'` tries Playwright first, then system Chrome/Chromium via CDP. */
  engine?: BrowserSmokeEngine;
  /** Maximum navigation + settle wait in ms. Defaults to `15000`. */
  timeoutMs?: number;
  /** Post-load settle window in ms for async SPA chunks to finish mounting. Defaults to `500`. */
  settleMs?: number;
  /** Maximum time in ms to poll `document.querySelector(expectSelector)` after `settleMs`. Defaults to `3000` when `expectSelector` is set. */
  selectorTimeoutMs?: number;
  /** Ignore automatic browser `/favicon.ico` 404 requests. Defaults to `true`. */
  ignoreFavicon404?: boolean;
  /** Optional URL substrings excluded from HTTP >=400 network failure checks (e.g., intentional negative-contrast probes). */
  ignoreUrlPatterns?: ReadonlyArray<string>;
  /** Optional custom runner (useful for deterministic unit tests). */
  runner?: BrowserSmokeRunner;
}

/** Structured pass/fail verdict and per-check details emitted by `runBrowserSmoke`. */
export interface BrowserSmokeReport {
  ok: boolean;
  engine: string;
  finalUrl?: string;
  checks: VerificationCheckResult[];
}
