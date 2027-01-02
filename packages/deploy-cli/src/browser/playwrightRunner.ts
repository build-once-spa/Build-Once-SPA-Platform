import { BROWSER_SMOKE_ENGINE } from './constants.ts';
import { pollForDomSnapshot } from './selectorPoll.ts';
import type { BrowserSmokeObservation, ResolvedBrowserSmokeInput } from './types.ts';

/** Minimal Playwright page surface required for headless smoke checks. */
export interface PlaywrightPageLike {
  on: (event: string, listener: (...args: unknown[]) => void) => void;
  goto: (url: string, opts: { waitUntil: string; timeout: number }) => Promise<unknown>;
  waitForTimeout: (ms: number) => Promise<void>;
  evaluate: <T>(fn: (...args: unknown[]) => T, arg?: unknown) => Promise<T>;
  url: () => string;
}

/** Minimal Playwright module surface required by `runWithPlaywright`. */
export interface PlaywrightModuleLike {
  chromium: {
    launch: (opts: { headless: boolean }) => Promise<{
      newPage: () => Promise<PlaywrightPageLike>;
      close: () => Promise<void>;
    }>;
  };
}

/** Optional dependency overrides for unit testing `runWithPlaywright`. */
export interface PlaywrightRunnerDeps {
  readonly loadPlaywright?: () => Promise<PlaywrightModuleLike | undefined>;
}

const tryLoadPlaywright = async (): Promise<PlaywrightModuleLike | undefined> => {
  for (const pkg of ['playwright', 'playwright-core']) {
    try {
      const mod = (await import(pkg)) as Record<string, unknown>;
      if (mod && typeof mod['chromium'] === 'object' && mod['chromium'] !== null) {
        return mod as unknown as PlaywrightModuleLike;
      }
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err ? err.code : undefined;
      if (code === 'ERR_MODULE_NOT_FOUND' || code === 'MODULE_NOT_FOUND') {
        continue;
      }
      throw err;
    }
  }
  return undefined;
};

/** Runs headless smoke verification using Playwright when installed (or injected deps). */
export const runWithPlaywright = async (
  input: ResolvedBrowserSmokeInput,
  deps?: PlaywrightRunnerDeps,
): Promise<BrowserSmokeObservation | undefined> => {
  const pw = await (deps?.loadPlaywright ? deps.loadPlaywright() : tryLoadPlaywright());
  if (!pw) return undefined;

  const browser = await pw.chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    const failedResponses: Array<{ url: string; status: number }> = [];

    page.on('console', (msg: unknown) => {
      const m = msg as { type?: () => string; text?: () => string };
      if (m.type?.() === 'error') consoleErrors.push(m.text?.() ?? 'console.error');
    });
    page.on('pageerror', (err: unknown) => {
      pageErrors.push(err instanceof Error ? err.message : String(err));
    });
    page.on('response', (res: unknown) => {
      const r = res as { status?: () => number; url?: () => string };
      const status = r.status?.() ?? 0;
      if (status >= 400) failedResponses.push({ url: r.url?.() ?? '', status });
    });

    await page.goto(input.targetUrl, { waitUntil: 'networkidle', timeout: input.timeoutMs });
    if (input.settleMs > 0) await page.waitForTimeout(input.settleMs);

    const dom = await pollForDomSnapshot(
      () =>
        page.evaluate(
          (selector: unknown) => {
            const doc = (
              globalThis as {
                document?: {
                  title?: string;
                  body?: { innerText?: string };
                  querySelector?: (s: string) => unknown;
                };
              }
            ).document;
            return {
              title: doc?.title ?? '',
              bodyText: doc?.body?.innerText ?? '',
              selectorFound:
                typeof selector === 'string' && selector.length > 0
                  ? Boolean(doc?.querySelector?.(selector))
                  : true,
            };
          },
          input.expectSelector ?? '',
        ),
      {
        expectSelector: input.expectSelector,
        selectorTimeoutMs: input.selectorTimeoutMs,
      },
    );

    return {
      engine: BROWSER_SMOKE_ENGINE.PLAYWRIGHT,
      finalUrl: page.url(),
      title: dom.title,
      bodyText: dom.bodyText,
      selectorFound: dom.selectorFound,
      consoleErrors,
      pageErrors,
      failedResponses,
    };
  } finally {
    await browser.close();
  }
};
