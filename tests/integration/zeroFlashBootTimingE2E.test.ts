import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import { describe, it } from 'node:test';
import { transformAppShellHtml } from '@build-once-spa/runtime-base-path';

const BASE_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>Boot Shell Timing E2E</title>
  </head>
  <body>
    <div id="app"></div>
  </body>
</html>`;

function findChromeBinary(): string | null {
  const candidates = [
    process.env['CHROME_BIN'],
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter((p): p is string => Boolean(p));

  return candidates.find((p) => fs.existsSync(p)) ?? null;
}

function buildRoutes(): Readonly<Record<string, string>> {
  const delayedHtml = transformAppShellHtml(BASE_HTML, {
    mode: 'delayed',
    label: 'Timing Probe',
    delayMs: 400,
    styleId: 'demo-critical-css',
  });

  const fastHydrationHtml = delayedHtml.replace(
    '</body>',
    `<script>
      setTimeout(function () {
        var el = document.querySelector('[data-boot-shell]');
        window.__fastHydrationPeakOpacity = el ? Number(getComputedStyle(el).opacity) : -1;
        if (el) el.remove();
        var root = document.getElementById('app');
        if (root) root.setAttribute('data-layout-mode', 'hydrated');
      }, 50);
    </script></body>`,
  );

  const legacyFlashHtml = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <style id="demo-critical-css">
      #app:not([data-layout-mode]) { opacity: 0.85; min-height: 100vh; }
    </style>
  </head>
  <body>
    <div id="app">Loading Application...</div>
  </body>
</html>`;

  const brokenCascadeHtml = delayedHtml.replace(
    '</head>',
    '<style>[data-boot-shell] { animation: buildOnceBootReveal 160ms ease-out forwards !important; }</style>\n</head>',
  );

  return {
    '/delayed': delayedHtml,
    '/delayed-fast-hydration': fastHydrationHtml,
    '/legacy-flash': legacyFlashHtml,
    '/broken-cascade': brokenCascadeHtml,
  };
}

async function startHtmlServer(routes: Readonly<Record<string, string>>) {
  const server = http.createServer((req, res) => {
    const pathname = (req.url || '/').split('?')[0] ?? '/';
    const body = routes[pathname];
    if (!body) {
      res.writeHead(404);
      res.end('Not Found');
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(body);
  });

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  const addr = server.address();
  assert.ok(addr && typeof addr !== 'string');
  return { server, baseUrl: `http://127.0.0.1:${addr.port}` };
}

interface CdpSession {
  send(method: string, params?: Record<string, unknown>): Promise<Record<string, unknown>>;
  evaluate<T>(expression: string): Promise<T>;
  close(): void;
}

async function openCdpSession(chrome: string): Promise<CdpSession> {
  const proc = spawn(
    chrome,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--remote-debugging-port=0',
      '--window-size=1280,720',
      'about:blank',
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] },
  );

  let ws: WebSocket | null = null;
  try {
    const wsUrl = await new Promise<string>((resolve, reject) => {
      let stderrBuf = '';
      const timer = setTimeout(() => reject(new Error(`Chrome CDP startup timed out: ${stderrBuf}`)), 15_000);
      proc.stderr.on('data', (chunk: Buffer) => {
        stderrBuf += chunk.toString('utf8');
        const match = /DevTools listening on (ws:\/\/[^\s]+)/.exec(stderrBuf);
        if (match?.[1]) {
          clearTimeout(timer);
          resolve(match[1]);
        }
      });
      proc.once('exit', (code) => {
        clearTimeout(timer);
        reject(new Error(`Chrome exited early (${code}): ${stderrBuf}`));
      });
    });

    const parsed = new URL(wsUrl);
    const listRes = await fetch(`http://127.0.0.1:${parsed.port}/json/list`);
    const targets = (await listRes.json()) as Array<{ type: string; webSocketDebuggerUrl?: string }>;
    const pageWsUrl = targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl)?.webSocketDebuggerUrl;
    assert.ok(pageWsUrl, 'Expected DevTools page WebSocket URL');

    const socket = new WebSocket(pageWsUrl);
    ws = socket;
    await new Promise<void>((resolve, reject) => {
      socket.addEventListener('open', () => resolve(), { once: true });
      socket.addEventListener('error', (e) => reject(e), { once: true });
    });

    let seq = 0;
    const pending = new Map<number, { resolve: (v: Record<string, unknown>) => void; reject: (e: Error) => void }>();
    socket.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data)) as { id?: number; result?: Record<string, unknown>; error?: { message: string } };
      if (typeof msg.id === 'number' && pending.has(msg.id)) {
        const entry = pending.get(msg.id)!;
        pending.delete(msg.id);
        if (msg.error) entry.reject(new Error(msg.error.message));
        else entry.resolve(msg.result ?? {});
      }
    });

    const send = (method: string, params: Record<string, unknown> = {}): Promise<Record<string, unknown>> =>
      new Promise((resolve, reject) => {
        const id = ++seq;
        pending.set(id, { resolve, reject });
        socket.send(JSON.stringify({ id, method, params }));
      });

    await send('Page.enable');
    await send('Runtime.enable');

    return {
      send,
      async evaluate<T>(expression: string): Promise<T> {
        const res = await send('Runtime.evaluate', {
          expression,
          awaitPromise: true,
          returnByValue: true,
        });
        return (res['result'] as { value: T }).value;
      },
      close() {
        try {
          socket.close();
        } finally {
          proc.kill('SIGKILL');
        }
      },
    };
  } catch (err) {
    if (ws) ws.close();
    proc.kill('SIGKILL');
    throw err;
  }
}

async function navigateAndWait(cdp: CdpSession, url: string): Promise<void> {
  await cdp.send('Page.navigate', { url });
  for (let i = 0; i < 40; i += 1) {
    const ready = await cdp.evaluate<boolean>(`document.readyState !== 'loading' && Boolean(document.body)`);
    if (ready) return;
    await new Promise((r) => setTimeout(r, 25));
  }
  throw new Error(`Timed out waiting for navigation to ${url}`);
}

const chromeBin = findChromeBinary();

describe('Zero-Flash Boot Shell Chromium Timing Contract', { skip: !chromeBin }, () => {
  it('verifies Web Animations API timing, reduced-motion snap, real wall-clock transition, and negative controls in Chrome', async () => {
    assert.ok(chromeBin);
    const { server, baseUrl } = await startHtmlServer(buildRoutes());
    const cdp = await openCdpSession(chromeBin);

    try {
      await navigateAndWait(cdp, `${baseUrl}/delayed`);
      const scrubbed = await cdp.evaluate<{
        delay: number;
        duration: number;
        fill: string;
        at0: number;
        at200: number;
        at399: number;
        at480: number;
        at560: number;
      }>(`(() => {
        const el = document.querySelector('[data-boot-shell]');
        const anim = el.getAnimations().find((a) => a.animationName === 'buildOnceBootReveal');
        anim.pause();
        const timing = anim.effect.getComputedTiming();
        const readAt = (ms) => { anim.currentTime = ms; return Number(getComputedStyle(el).opacity); };
        return {
          delay: Number(timing.delay),
          duration: Number(timing.duration),
          fill: String(timing.fill),
          at0: readAt(0),
          at200: readAt(200),
          at399: readAt(399),
          at480: readAt(480),
          at560: readAt(560),
        };
      })()`);

      assert.equal(scrubbed.delay, 400);
      assert.equal(scrubbed.duration, 160);
      assert.equal(scrubbed.fill, 'forwards');
      assert.equal(scrubbed.at0, 0);
      assert.equal(scrubbed.at200, 0);
      assert.equal(scrubbed.at399, 0);
      assert.ok(scrubbed.at480 > 0 && scrubbed.at480 < 1, `expected mid-fade opacity at 480ms, got ${scrubbed.at480}`);
      assert.equal(scrubbed.at560, 1);

      await cdp.send('Emulation.setEmulatedMedia', {
        features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
      });
      await navigateAndWait(cdp, `${baseUrl}/delayed`);
      const reduced = await cdp.evaluate<{
        delay: number;
        duration: number;
        at399: number;
        at401: number;
      }>(`(() => {
        const el = document.querySelector('[data-boot-shell]');
        const anim = el.getAnimations().find((a) => a.animationName === 'buildOnceBootReveal');
        anim.pause();
        const timing = anim.effect.getComputedTiming();
        const readAt = (ms) => { anim.currentTime = ms; return Number(getComputedStyle(el).opacity); };
        return {
          delay: Number(timing.delay),
          duration: Number(timing.duration),
          at399: readAt(399),
          at401: readAt(401),
        };
      })()`);

      assert.equal(reduced.delay, 400);
      assert.ok(reduced.duration <= 1, `expected reduced-motion snap duration <= 1ms, got ${reduced.duration}`);
      assert.equal(reduced.at399, 0);
      assert.equal(reduced.at401, 1);
      await cdp.send('Emulation.setEmulatedMedia', { features: [] });

      await cdp.send('Page.navigate', { url: `${baseUrl}/delayed` });
      let earlyOpacity = -1;
      for (let i = 0; i < 40; i += 1) {
        const sample = await cdp.evaluate<{ now: number; opacity: number } | null>(`(() => {
          const el = document.querySelector('[data-boot-shell]');
          return el ? { now: performance.now(), opacity: Number(getComputedStyle(el).opacity) } : null;
        })()`);
        if (sample && sample.now < 250) {
          earlyOpacity = sample.opacity;
          break;
        }
        await new Promise((r) => setTimeout(r, 15));
      }
      assert.equal(earlyOpacity, 0, 'wall-clock early paint before 250ms must stay at opacity 0');

      await new Promise((r) => setTimeout(r, 700));
      const settled = await cdp.evaluate<{ now: number; opacity: number }>(`(() => {
        const el = document.querySelector('[data-boot-shell]');
        return { now: performance.now(), opacity: Number(getComputedStyle(el).opacity) };
      })()`);
      assert.ok(settled.now >= 650);
      assert.equal(settled.opacity, 1);

      await navigateAndWait(cdp, `${baseUrl}/delayed-fast-hydration`);
      await new Promise((r) => setTimeout(r, 150));
      const fastPeakOpacity = await cdp.evaluate<number | undefined>('window.__fastHydrationPeakOpacity');
      assert.equal(fastPeakOpacity, 0, 'fast hydration before delayMs must remove shell at opacity 0');

      await navigateAndWait(cdp, `${baseUrl}/legacy-flash`);
      const legacyOpacity = await cdp.evaluate<number>(`Number(getComputedStyle(document.getElementById('app')).opacity)`);
      assert.ok(legacyOpacity > 0, 'legacy 0ms Loading... HTML must expose pre-fix flash (> 0 opacity)');

      await navigateAndWait(cdp, `${baseUrl}/broken-cascade`);
      const cascade = await cdp.evaluate<{ delay: number; at80: number }>(`(() => {
        const el = document.querySelector('[data-boot-shell]');
        const anim = el.getAnimations().find((a) => a.animationName === 'buildOnceBootReveal');
        anim.pause();
        anim.currentTime = 80;
        return {
          delay: Number(anim.effect.getComputedTiming().delay),
          at80: Number(getComputedStyle(el).opacity),
        };
      })()`);
      assert.equal(cascade.delay, 0);
      assert.ok(cascade.at80 > 0, 'shorthand cascade bug must trigger early visibility regression');
    } finally {
      cdp.close();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
