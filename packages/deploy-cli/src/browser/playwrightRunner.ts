import type { BrowserSmokeObservation, ResolvedBrowserSmokeInput } from './types.ts';

interface PlaywrightPageLike {
  on: (event: string, listener: (...args: unknown[]) => void) => void;
  goto: (url: string, opts: { waitUntil: string; timeout: number }) => Promise<unknown>;
  waitForTimeout: (ms: number) => Promise<void>;
  evaluate: <T>(fn: (...args: unknown[]) => T, arg?: unknown) => Promise<T>;
  url: () => string;
}

interface PlaywrightModuleLike {
  chromium: {
    launch: (opts: { headless: boolean }) => Promise<{
      newPage: () => Promise<PlaywrightPageLike>;
      close: () => Promise<void>;
    }>;
  };
}

async function tryLoadPlaywright(): Promise<PlaywrightModuleLike | undefined> {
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
}

export async function runWithPlaywright(
  input: ResolvedBrowserSmokeInput,
): Promise<BrowserSmokeObservation | undefined> {
  const pw = await tryLoadPlaywright();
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

    const dom = await page.evaluate(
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
    );

    return {
      engine: 'playwright',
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
}
