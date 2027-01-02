import fs from 'node:fs';
import fsp from 'node:fs/promises';

import { resolveChromePathEnv } from '../config/defaults.ts';
import { launchChromeCdp } from './chromeStartup.ts';
import { createCdpSession, type CdpSession } from './cdpSession.ts';
import { BROWSER_SMOKE_ENGINE } from './constants.ts';
import { pollForDomSnapshot } from './selectorPoll.ts';
import type { BrowserSmokeObservation, ResolvedBrowserSmokeInput } from './types.ts';

const SYSTEM_CHROME_CANDIDATES = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
];
const MIN_CHROME_STARTUP_TIMEOUT_MS = 30_000;

const getProp = (obj: unknown, key: string): unknown => {
  if (typeof obj !== 'object' || obj === null) return undefined;
  const hit = Object.entries(obj).find(([k]) => k === key);
  return hit ? hit[1] : undefined;
};

const findDebuggablePageWsUrl = (targetsRaw: unknown): string | undefined => {
  if (!Array.isArray(targetsRaw)) return undefined;
  for (const target of targetsRaw) {
    const type = getProp(target, 'type');
    const wsUrl = getProp(target, 'webSocketDebuggerUrl');
    if (type === 'page' && typeof wsUrl === 'string' && wsUrl.length > 0) {
      return wsUrl;
    }
  }
  return undefined;
};

const extractSmokeEvalValue = (evalRes: Record<string, unknown>, fallbackUrl: string): {
  finalUrl: string;
  title: string;
  bodyText: string;
  selectorFound: boolean;
} => {
  const val = getProp(evalRes['result'], 'value');
  const finalUrl = getProp(val, 'finalUrl');
  const title = getProp(val, 'title');
  const bodyText = getProp(val, 'bodyText');
  const selectorFound = getProp(val, 'selectorFound');
  return {
    finalUrl: typeof finalUrl === 'string' ? finalUrl : fallbackUrl,
    title: typeof title === 'string' ? title : '',
    bodyText: typeof bodyText === 'string' ? bodyText : '',
    selectorFound: selectorFound !== false,
  };
};

export const findSystemChromeExecutable = (): string | undefined => {
  const envPath = resolveChromePathEnv();
  if (envPath && fs.existsSync(envPath)) return envPath;
  return SYSTEM_CHROME_CANDIDATES.find((candidate) => fs.existsSync(candidate));
};

/** Navigates, waits for load + settle, and polls `expectSelector` over an active CDP session. */
export const collectCdpSmokeObservation = async (
  session: CdpSession,
  input: ResolvedBrowserSmokeInput,
): Promise<BrowserSmokeObservation> => {
  await session.send('Page.enable');
  await session.send('Runtime.enable');
  await session.send('Network.enable');
  await session.send('Page.navigate', { url: input.targetUrl });
  await session.waitForLoad(input.timeoutMs);

  if (input.settleMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, input.settleMs));
  }

  const selectorExpr = JSON.stringify(input.expectSelector ?? '');
  const evaluateExpression = `(() => {
    const sel = ${selectorExpr};
    return {
      finalUrl: window.location.href,
      title: document.title || '',
      bodyText: document.body ? (document.body.innerText || '') : '',
      selectorFound: sel ? Boolean(document.querySelector(sel)) : true
    };
  })()`;

  const extracted = await pollForDomSnapshot(
    async () => {
      const evalRes = await session.send('Runtime.evaluate', {
        expression: evaluateExpression,
        returnByValue: true,
      });
      return extractSmokeEvalValue(evalRes, input.targetUrl);
    },
    {
      expectSelector: input.expectSelector,
      selectorTimeoutMs: input.selectorTimeoutMs,
    },
  );

  return {
    engine: BROWSER_SMOKE_ENGINE.CHROME,
    finalUrl: extracted.finalUrl,
    title: extracted.title,
    bodyText: extracted.bodyText,
    selectorFound: extracted.selectorFound,
    consoleErrors: session.consoleErrors,
    pageErrors: session.pageErrors,
    failedResponses: session.failedResponses,
  };
};

export const runWithSystemChromeCdp = async (
  input: ResolvedBrowserSmokeInput,
): Promise<BrowserSmokeObservation | undefined> => {
  const chromeBin = findSystemChromeExecutable();
  if (!chromeBin) return undefined;

  const { proc, devToolsBase, userDataDir } = await launchChromeCdp(
    chromeBin,
    Math.max(input.timeoutMs, MIN_CHROME_STARTUP_TIMEOUT_MS),
  );

  try {
    const targetsRes = await fetch(`${devToolsBase}/json/list`);
    const targetsRaw: unknown = await targetsRes.json();
    const pageWsUrl = findDebuggablePageWsUrl(targetsRaw);
    if (!pageWsUrl) {
      throw new Error('Headless Chrome did not expose a debuggable page target.');
    }

    const session = await createCdpSession(pageWsUrl, input.timeoutMs);
    try {
      return await collectCdpSmokeObservation(session, input);
    } finally {
      session.close();
    }
  } finally {
    proc.kill('SIGKILL');
    await fsp.rm(userDataDir, { recursive: true, force: true }).catch(() => undefined);
  }
};
