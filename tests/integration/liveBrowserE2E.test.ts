import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

import { scaleToContainerWidth } from '@build-once-spa/example-shared';

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../..');
const CLINICAL_DIST = path.join(REPO_ROOT, 'examples/clinical-portal/dist');
const DEFENSE_DIST = path.join(REPO_ROOT, 'examples/mission-console/dist');
const FINANCE_DIST = path.join(REPO_ROOT, 'examples/pnl-explorer/dist');
const BIO_DIST = path.join(REPO_ROOT, 'examples/bio-imaging/dist');

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
};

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

function injectMetaBasePath(html: string, basePath: string): string {
  return html.replace('<head>', `<head>\n    <meta name="app-base-path" content="${basePath}" />`);
}

async function startSubpathServer() {
  const unexpected404s: string[] = [];

  const server = http.createServer(async (req, res) => {
    const pathname = (req.url || '/').split('?')[0] ?? '/';
    const isDefense = pathname.startsWith('/Build-Once-SPA-Platform/defense');
    const isFinance = pathname.startsWith('/Build-Once-SPA-Platform/finance');
    const isBio = pathname.startsWith('/Build-Once-SPA-Platform/bio');
    const mountPrefix = isDefense
      ? '/Build-Once-SPA-Platform/defense'
      : isFinance
        ? '/Build-Once-SPA-Platform/finance'
        : isBio
          ? '/Build-Once-SPA-Platform/bio'
          : '/Build-Once-SPA-Platform';
    const distRoot = isDefense ? DEFENSE_DIST : isFinance ? FINANCE_DIST : isBio ? BIO_DIST : CLINICAL_DIST;

    if (!pathname.startsWith(mountPrefix)) {
      res.writeHead(404);
      res.end('Not Found');
      return;
    }

    const rel = pathname.slice(mountPrefix.length).replace(/^\/+/, '');
    const candidate = path.join(distRoot, rel || 'index.html');
    const isAssetReq = rel.startsWith('assets/') || rel.endsWith('.json') || rel.endsWith('.js');

    try {
      const stat = await fsp.stat(candidate);
      if (stat.isFile()) {
        const ext = path.extname(candidate);
        let body = await fsp.readFile(candidate);
        if (ext === '.html') body = Buffer.from(injectMetaBasePath(body.toString('utf8'), mountPrefix), 'utf8');
        res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
        res.end(body);
        return;
      }
    } catch {
      if (isAssetReq) {
        unexpected404s.push(pathname);
        res.writeHead(404);
        res.end(`Missing asset: ${pathname}`);
        return;
      }
    }

    const indexHtml = injectMetaBasePath(await fsp.readFile(path.join(distRoot, 'index.html'), 'utf8'), mountPrefix);
    res.writeHead(200, { 'Content-Type': MIME_TYPES['.html'] });
    res.end(indexHtml);
  });

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  return { server, baseUrl: `http://127.0.0.1:${address.port}`, unexpected404s };
}

interface CraftProbeResult {
  readonly scrollWidth: number;
  readonly innerWidth: number;
  readonly hasSkipLink: boolean;
  readonly emojiButtons: readonly string[];
  readonly rovingNextActive: boolean;
  readonly rovingFocusRetained: boolean;
  readonly drawerOpened: boolean;
  readonly drawerClosedOnEscape: boolean;
  readonly drawerFocusRestored: boolean;
  readonly roleTabSwitched: boolean;
  readonly sixthRoleSwitched: boolean;
  readonly guidedTourPresent: boolean;
  readonly bioAllStepsVerified: boolean;
  readonly fmvCinemaHudVerified: boolean;
  readonly dogfoodOpened: boolean;
  readonly dogfoodSweepPassed: boolean;
  readonly consoleErrors: readonly string[];
}

async function runCdpCraftProbe(chrome: string, url: string, width: number, height: number): Promise<CraftProbeResult> {
  const proc = spawn(
    chrome,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--remote-debugging-port=0',
      `--window-size=${width},${height}`,
      'about:blank',
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] },
  );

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
    assert.ok(pageWsUrl, 'Expected DevTools page target WebSocket URL');

    const ws = new WebSocket(pageWsUrl);
    await new Promise<void>((resolve, reject) => {
      ws.addEventListener('open', () => resolve(), { once: true });
      ws.addEventListener('error', (e) => reject(e), { once: true });
    });

    let seq = 0;
    const pending = new Map<number, { resolve: (v: Record<string, unknown>) => void; reject: (e: Error) => void }>();
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data)) as { id?: number; result?: Record<string, unknown>; error?: { message: string } };
      if (typeof msg.id === 'number' && pending.has(msg.id)) {
        const p = pending.get(msg.id)!;
        pending.delete(msg.id);
        if (msg.error) p.reject(new Error(msg.error.message));
        else p.resolve(msg.result ?? {});
      }
    });

    const send = (method: string, params: Record<string, unknown> = {}): Promise<Record<string, unknown>> =>
      new Promise((resolve, reject) => {
        const id = ++seq;
        pending.set(id, { resolve, reject });
        ws.send(JSON.stringify({ id, method, params }));
      });

    await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: width <= 500,
    });
    await send('Page.navigate', { url });

    for (let attempt = 0; attempt < 40; attempt += 1) {
      const readyRes = await send('Runtime.evaluate', {
        expression: `Boolean(document.querySelector('[role="tablist"]') && document.querySelector('a.skip-link'))`,
        returnByValue: true,
      });
      if ((readyRes['result'] as { value?: boolean } | undefined)?.value === true) break;
      await new Promise((r) => setTimeout(r, 150));
    }

    const evalExpr = `(async () => {
      const scrollWidth = document.documentElement.scrollWidth;
      const innerWidth = window.innerWidth;
      const hasSkipLink = Boolean(document.querySelector('a.skip-link[href="#top"]'));
      const emojiRe = /[\\u23F8\\u23EE\\u23ED\\u2B07\\u{1F300}-\\u{1FAFF}]/u;
      const emojiButtons = Array.from(document.querySelectorAll('button')).map((b) => b.textContent || '').filter((t) => emojiRe.test(t));

      const findVisibleTablist = () =>
        Array.from(document.querySelectorAll('[role="tablist"]')).find((el) => !el.closest('details:not([open])')) ??
        document.querySelector('[role="tablist"]');
      const tablist = findVisibleTablist();
      const tabs = tablist ? Array.from(tablist.querySelectorAll('[role="tab"]')) : [];
      let rovingNextActive = false;
      let rovingFocusRetained = false;
      if (tabs.length >= 2) {
        tabs[0].focus();
        tabs[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
        const updatedTablist = findVisibleTablist();
        const updatedTabs = updatedTablist ? Array.from(updatedTablist.querySelectorAll('[role="tab"]')) : [];
        rovingNextActive = updatedTabs[1]?.getAttribute('aria-selected') === 'true';
        rovingFocusRetained = document.activeElement === updatedTabs[1];
      }

      const openBtn = document.querySelector('#btn-mobile-nav');
      const drawer = document.querySelector('#mobile-nav-drawer');
      let drawerOpened = false;
      let drawerClosedOnEscape = false;
      let drawerFocusRestored = false;
      if (openBtn && drawer) {
        openBtn.click();
        drawerOpened = !drawer.hidden && openBtn.getAttribute('aria-expanded') === 'true';
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
        drawerClosedOnEscape = drawer.hidden && openBtn.getAttribute('aria-expanded') === 'false';
        drawerFocusRestored = document.activeElement === openBtn;
      }

      const roleCtoBtn = document.querySelector('button[data-role-tab="cto"]');
      let roleTabSwitched = false;
      if (roleCtoBtn instanceof HTMLElement) {
        roleCtoBtn.click();
        roleTabSwitched = document.querySelector('button[data-role-tab="cto"]')?.getAttribute('aria-selected') === 'true';
      }

      const roleAcadBtn = document.querySelector('button[data-role-tab="academic-researcher"]');
      let sixthRoleSwitched = false;
      if (roleAcadBtn instanceof HTMLElement) {
        roleAcadBtn.click();
        sixthRoleSwitched = document.querySelector('button[data-role-tab="academic-researcher"]')?.getAttribute('aria-selected') === 'true';
      }

      const guidedTourPresent = Boolean(document.querySelector('#guided-tour-bar'));
      let bioAllStepsVerified = true;
      if (document.querySelector('#btn-hero-race') instanceof HTMLElement) {
        document.querySelector('#btn-hero-race').click();
        document.querySelector('button[data-lut-mode="sobel"]')?.click();
        document.querySelector('button[data-mutation-preset="nonsense"]')?.click();
        const prog = document.querySelector('#tour-progress-pill')?.textContent || '';
        const verdict = document.querySelector('#mutation-verdict')?.textContent || '';
        bioAllStepsVerified = prog.includes('All Steps Verified') && verdict.includes('NONSENSE MUTATION');
      }

      let fmvCinemaHudVerified = true;
      const vp = document.querySelector('#fmv-viewport');
      if (vp instanceof HTMLElement) {
        const hud = vp.querySelector('.fmv-hud');
        const fsBtn = vp.querySelector('#btn-fs');
        const scrub = vp.querySelector('#fmv-scrubber');
        const vid = vp.querySelector('#fmv-video');
        const noNativeControls = Boolean(vid && !vid.hasAttribute('controls'));
        const vpRect = vp.getBoundingClientRect();
        const hudBtns = hud ? Array.from(hud.querySelectorAll('button, select')).filter((el) => getComputedStyle(el).display !== 'none') : [];
        let overlapOrEscape = false;
        const rects = hudBtns.map((el) => el.getBoundingClientRect());
        for (let i = 0; i < rects.length; i += 1) {
          const r = rects[i];
          if (r.left < vpRect.left - 1 || r.right > vpRect.right + 1 || r.top < vpRect.top - 1 || r.bottom > vpRect.bottom + 1) overlapOrEscape = true;
          for (let j = i + 1; j < rects.length; j += 1) {
            const b = rects[j];
            if (r.left < b.right - 1 && r.right > b.left + 1 && r.top < b.bottom - 1 && r.bottom > b.top + 1) overlapOrEscape = true;
          }
        }
        fmvCinemaHudVerified = Boolean(hud && fsBtn && scrub && noNativeControls && hudBtns.length >= 4 && !overlapOrEscape);
      }

      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'D', shiftKey: true, bubbles: true, cancelable: true }));
      const dogfoodDrawer = document.querySelector('#layout-dogfood-drawer');
      const dogfoodOpened = Boolean(dogfoodDrawer && !dogfoodDrawer.hidden);
      let dogfoodSweepPassed = false;
      const sweepBtn = document.querySelector('#btn-dogfood-sweep');
      if (dogfoodOpened && sweepBtn instanceof HTMLElement) {
        sweepBtn.click();
        const sweepOut = document.querySelector('#dogfood-sweep-output');
        dogfoodSweepPassed = Boolean(sweepOut && sweepOut.textContent && sweepOut.textContent.includes('PASS:'));
      }
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));

      return { scrollWidth, innerWidth, hasSkipLink, emojiButtons, rovingNextActive, rovingFocusRetained, drawerOpened, drawerClosedOnEscape, drawerFocusRestored, roleTabSwitched, sixthRoleSwitched, guidedTourPresent, bioAllStepsVerified, fmvCinemaHudVerified, dogfoodOpened, dogfoodSweepPassed, consoleErrors: [] };
    })()`;

    const evalRes = await send('Runtime.evaluate', {
      expression: evalExpr,
      awaitPromise: true,
      returnByValue: true,
    });
    ws.close();

    const value = (evalRes['result'] as { value?: CraftProbeResult } | undefined)?.value;
    assert.ok(value, 'Expected CraftProbeResult from headless Chrome');
    return value;
  } finally {
    proc.kill('SIGKILL');
  }
}

interface BoxContainmentSnapshot {
  readonly width: number;
  readonly height: number;
  readonly layoutMode: string | null;
  readonly layoutStrict: string | null;
  readonly layoutOverride: string | null;
  readonly navToggleDisplay: string;
  readonly topnavDisplay: string;
  readonly docOverflowPx: number;
  readonly scrollOverflows: readonly string[];
  readonly parentEscapes: readonly string[];
  readonly svgTextOverflows: readonly string[];
}

const BOX_CONTAINMENT_EXPR = `(() => {
  const root = document.querySelector('#portal-root, #mission-root, #pnl-root, #bio-root') || document.documentElement;
  const navBtn = document.querySelector('#btn-mobile-nav');
  const topnav = document.querySelector('.topnav');
  const docOverflowPx = Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
  const describeEl = (el) => {
    const cls = typeof el.className === 'string' ? el.className.trim().split(/\\s+/).filter(Boolean).slice(0, 2).join('.') : '';
    return el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (cls ? '.' + cls : '');
  };
  const isVisible = (el) => {
    if (el.hidden || el.closest('[hidden]') || el.classList.contains('skip-link')) return false;
    const style = getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    const r = el.getBoundingClientRect();
    return r.width > 0.5 && r.height > 0.5;
  };

  const scrollOverflows = [];
  for (const el of root.querySelectorAll('*')) {
    if (el instanceof SVGElement || !isVisible(el)) continue;
    const style = getComputedStyle(el);
    if (style.overflowX === 'auto' || style.overflowX === 'scroll' || style.textOverflow === 'ellipsis') continue;
    if (el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 2) {
      scrollOverflows.push(describeEl(el) + ' (scrollWidth=' + el.scrollWidth + ' > clientWidth=' + el.clientWidth + ')');
    }
  }

  const hasHorizontalScrollAncestor = (el) => {
    let cur = el.parentElement;
    while (cur && cur !== root) {
      const s = getComputedStyle(cur);
      if (s.overflowX === 'auto' || s.overflowX === 'scroll') return true;
      cur = cur.parentElement;
    }
    return false;
  };

  const parentEscapes = [];
  const boxSelector = 'button, .panel, .kv-box, .matrix-card, .diff-card, .case-row, .badge, .badge-chip, .pill, .status-pill, .http-pill, .pk-tag, .audit-row, .audit-item, .telem-card, .cold-step, .glossary-card, .vgrid-shell, .role-card, .role-metric, .pivot-card';
  for (const el of root.querySelectorAll(boxSelector)) {
    if (!isVisible(el)) continue;
    const parent = el.parentElement;
    if (!parent || !isVisible(parent)) continue;
    const cr = el.getBoundingClientRect();
    const pr = parent.getBoundingClientRect();
    const inHScroll = hasHorizontalScrollAncestor(el);
    if (cr.right > pr.right + 2 || cr.left < pr.left - 2 || (!inHScroll && cr.right > window.innerWidth + 2)) {
      parentEscapes.push(
        describeEl(el) + ' [' + Math.round(cr.left) + '..' + Math.round(cr.right) + '] escapes ' + describeEl(parent) + ' [' + Math.round(pr.left) + '..' + Math.round(pr.right) + ']'
      );
    }
  }

  const svgTextOverflows = [];
  for (const textEl of root.querySelectorAll('svg text')) {
    if (!isVisible(textEl)) continue;
    const parentGroup = textEl.parentElement;
    const rectEl = parentGroup ? parentGroup.querySelector('rect') : null;
    if (!rectEl) continue;
    const tb = textEl.getBoundingClientRect();
    const rb = rectEl.getBoundingClientRect();
    if (tb.right > rb.right + 2 || tb.left < rb.left - 2) {
      svgTextOverflows.push((textEl.textContent || '').trim() + ' overflows svg rect');
    }
  }

  return {
    width: window.innerWidth,
    height: window.innerHeight,
    layoutMode: root.getAttribute('data-layout-mode'),
    layoutStrict: root.getAttribute('data-layout-strict'),
    layoutOverride: root.getAttribute('data-layout-override'),
    navToggleDisplay: navBtn ? getComputedStyle(navBtn).display : 'missing',
    topnavDisplay: topnav ? getComputedStyle(topnav).display : 'missing',
    docOverflowPx,
    scrollOverflows: scrollOverflows.slice(0, 10),
    parentEscapes: parentEscapes.slice(0, 10),
    svgTextOverflows: svgTextOverflows.slice(0, 10),
  };
})()`;

async function runCdpResizeAndContainmentSuite(
  chrome: string,
  url: string,
  steps: ReadonlyArray<{ width: number; height: number }>,
): Promise<BoxContainmentSnapshot[]> {
  const initial = steps[0]!;
  const proc = spawn(
    chrome,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--remote-debugging-port=0',
      `--window-size=${initial.width},${initial.height}`,
      'about:blank',
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] },
  );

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
    assert.ok(pageWsUrl, 'Expected DevTools page target WebSocket URL');

    const ws = new WebSocket(pageWsUrl);
    await new Promise<void>((resolve, reject) => {
      ws.addEventListener('open', () => resolve(), { once: true });
      ws.addEventListener('error', (e) => reject(e), { once: true });
    });

    let seq = 0;
    const pending = new Map<number, { resolve: (v: Record<string, unknown>) => void; reject: (e: Error) => void }>();
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data)) as { id?: number; result?: Record<string, unknown>; error?: { message: string } };
      if (typeof msg.id === 'number' && pending.has(msg.id)) {
        const p = pending.get(msg.id)!;
        pending.delete(msg.id);
        if (msg.error) p.reject(new Error(msg.error.message));
        else p.resolve(msg.result ?? {});
      }
    });

    const send = (method: string, params: Record<string, unknown> = {}): Promise<Record<string, unknown>> =>
      new Promise((resolve, reject) => {
        const id = ++seq;
        pending.set(id, { resolve, reject });
        ws.send(JSON.stringify({ id, method, params }));
      });

    await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride', {
      width: initial.width,
      height: initial.height,
      deviceScaleFactor: 1,
      mobile: initial.width < 640,
    });
    await send('Page.navigate', { url });

    for (let attempt = 0; attempt < 40; attempt += 1) {
      const readyRes = await send('Runtime.evaluate', {
        expression: `Boolean(document.querySelector('[role="tablist"]') && document.querySelector('#portal-root[data-layout-mode], #mission-root[data-layout-mode], #pnl-root[data-layout-mode], #bio-root[data-layout-mode]'))`,
        returnByValue: true,
      });
      if ((readyRes['result'] as { value?: boolean } | undefined)?.value === true) break;
      await new Promise((r) => setTimeout(r, 150));
    }

    await send('Runtime.evaluate', {
      expression: `(() => {
        const proofBtn = document.querySelector('#btn-cold-start-proof, #btn-cold-start-audit');
        if (proofBtn instanceof HTMLElement) proofBtn.click();
        const glossary = document.querySelector('details.glossary-panel');
        if (glossary instanceof HTMLDetailsElement) glossary.open = true;
      })()`,
    });

    const results: BoxContainmentSnapshot[] = [];
    for (const step of steps) {
      await send('Emulation.setDeviceMetricsOverride', {
        width: step.width,
        height: step.height,
        deviceScaleFactor: 1,
        mobile: step.width < 640,
      });
      await send('Runtime.evaluate', {
        expression: `new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`,
        awaitPromise: true,
      });
      const res = await send('Runtime.evaluate', { expression: BOX_CONTAINMENT_EXPR, returnByValue: true });
      const snap = (res['result'] as { value?: BoxContainmentSnapshot } | undefined)?.value;
      assert.ok(snap, `Expected BoxContainmentSnapshot at ${step.width}x${step.height}`);
      results.push(snap);
    }

    ws.close();
    return results;
  } finally {
    proc.kill('SIGKILL');
  }
}

interface HeaderThemeLensSnapshot {
  readonly width: number;
  readonly docOverflowPx: number;
  readonly headMountedStyle: boolean;
  readonly inlineRootStylesCount: number;
  readonly clippedHeaderItems: readonly string[];
  readonly headerOverlaps: readonly string[];
  readonly topnavRowsSpreadPx: number;
  readonly initialTheme: string | null;
  readonly lightTheme: string | null;
  readonly restoredTheme: string | null;
  readonly darkBg: string;
  readonly lightBg: string;
  readonly restoredBg: string;
  readonly heroLensUrlSynced: boolean;
  readonly heroLensCalloutSynced: boolean;
  readonly bottomRoleTabSynced: boolean;
  readonly heroLensSyncedFromBottom: boolean;
  readonly sliderSameNode: boolean;
  readonly sliderModes: readonly (string | null)[];
  readonly sliderWidths: readonly string[];
  readonly clinicalPutItemAllowVerified: boolean;
  readonly clinicalPutItemDenyVerified: boolean;
  readonly clinicalPreviewToggleVerified: boolean;
  readonly bioSlidersVerified: boolean;
}

const HEADER_THEME_LENS_EXPR = `(() => {
  const root = document.querySelector('#portal-root, #mission-root, #pnl-root, #bio-root') || document.documentElement;
  const isVisible = (el) => {
    if (!el || el.hidden || el.closest('[hidden]')) return false;
    const s = getComputedStyle(el);
    if (s.display === 'none' || s.visibility === 'hidden') return false;
    const r = el.getBoundingClientRect();
    return r.width > 0.5 && r.height > 0.5;
  };
  const describeEl = (el) => {
    const cls = typeof el.className === 'string' ? el.className.trim().split(/\\s+/).filter(Boolean).slice(0, 2).join('.') : '';
    return el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (cls ? '.' + cls : '');
  };

  const clippedHeaderItems = [];
  const headerCheckEls = document.querySelectorAll('.topbar .brand, .topbar .brand span, .topbar .topnav a, .topbar .pill, .topbar .status-pill, .topbar #theme-toggle, .topbar #btn-layout-dogfood, .topbar #btn-mobile-nav');
  for (const el of headerCheckEls) {
    if (!isVisible(el)) continue;
    if (el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1) {
      clippedHeaderItems.push(describeEl(el) + ' (' + el.scrollWidth + '>' + el.clientWidth + ')');
    }
  }

  const headerOverlaps = [];
  const topbarItems = Array.from(document.querySelectorAll('.topbar .brand, .topbar .topnav a, .topbar-actions > *')).filter(isVisible);
  const topbarRects = topbarItems.map((el) => ({ el, r: el.getBoundingClientRect() }));
  for (let i = 0; i < topbarRects.length; i += 1) {
    for (let j = i + 1; j < topbarRects.length; j += 1) {
      const a = topbarRects[i];
      const b = topbarRects[j];
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
      if (a.r.left < b.r.right - 1 && a.r.right > b.r.left + 1 && a.r.top < b.r.bottom - 1 && a.r.bottom > b.r.top + 1) {
        headerOverlaps.push(describeEl(a.el) + ' overlaps ' + describeEl(b.el));
      }
    }
  }

  const navLinks = Array.from(document.querySelectorAll('.topbar .topnav a')).filter(isVisible);
  const navTops = navLinks.map((a) => a.getBoundingClientRect().top);
  const topnavRowsSpreadPx = navTops.length > 1 ? Math.round(Math.max(...navTops) - Math.min(...navTops)) : 0;

  const headMountedStyle = Boolean(document.head.querySelector('style[id$="-styles"]'));
  const inlineRootStylesCount = root.querySelectorAll('style').length;
  const docOverflowPx = Math.max(0, document.documentElement.scrollWidth - window.innerWidth);

  const themeBtn = document.querySelector('#theme-toggle');
  const initialTheme = document.documentElement.getAttribute('data-theme');
  const darkBg = getComputedStyle(document.body).backgroundColor;
  let lightTheme = initialTheme;
  let lightBg = darkBg;
  let restoredTheme = initialTheme;
  let restoredBg = darkBg;
  if (themeBtn instanceof HTMLElement) {
    themeBtn.click();
    lightTheme = document.documentElement.getAttribute('data-theme');
    lightBg = getComputedStyle(document.body).backgroundColor;
    themeBtn.click();
    restoredTheme = document.documentElement.getAttribute('data-theme');
    restoredBg = getComputedStyle(document.body).backgroundColor;
  }

  let heroLensUrlSynced = false;
  let heroLensCalloutSynced = false;
  let bottomRoleTabSynced = false;
  let heroLensSyncedFromBottom = false;
  const roleDetails = document.querySelector('#role-perspectives');
  const roleSummary = roleDetails?.querySelector('summary');
  if (roleDetails instanceof HTMLDetailsElement && roleSummary instanceof HTMLElement) {
    if (!roleDetails.open) roleSummary.click();
    const ctoBtn = document.querySelector('button[data-role-tab="cto"]');
    if (ctoBtn instanceof HTMLElement) {
      ctoBtn.click();
      heroLensUrlSynced = window.location.search.includes('lens=cto');
      heroLensCalloutSynced = (document.querySelector('#role-perspectives summary')?.textContent || '').includes('CTO');
      bottomRoleTabSynced = document.querySelector('button[data-role-tab="cto"]')?.getAttribute('aria-selected') === 'true';
      document.querySelector('button[data-role-tab="academic-researcher"]')?.click();
      heroLensSyncedFromBottom =
        document.querySelector('button[data-role-tab="academic-researcher"]')?.getAttribute('aria-selected') === 'true' &&
        Boolean(document.querySelector('#role-perspectives')?.hasAttribute('open'));
    }
  }

  let sliderSameNode = true;
  const sliderModes = [];
  const sliderWidths = [];
  if (window.innerWidth >= 1024) {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'D', shiftKey: true, bubbles: true, cancelable: true }));
    const lockedSlider = document.querySelector('#dogfood-scale');
    if (!(lockedSlider instanceof HTMLInputElement) || !lockedSlider.disabled || lockedSlider.getAttribute('aria-disabled') !== 'true') {
      sliderSameNode = false;
    }
    document.querySelector('#btn-dogfood-strict')?.click();
    const sliderBefore = document.querySelector('#dogfood-scale');
    if (sliderBefore instanceof HTMLInputElement && !sliderBefore.disabled) {
      for (const nextVal of ['0.1', '0.5', '0.9']) {
        sliderBefore.value = nextVal;
        sliderBefore.dispatchEvent(new Event('input', { bubbles: true }));
        if (document.querySelector('#dogfood-scale') !== sliderBefore) sliderSameNode = false;
        sliderModes.push(root.getAttribute('data-layout-mode'));
        const wInput = document.querySelector('#dogfood-width');
        sliderWidths.push(wInput instanceof HTMLInputElement ? wInput.value : '');
      }
    } else {
      sliderSameNode = false;
    }
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  }

  let clinicalPutItemAllowVerified = true;
  let clinicalPutItemDenyVerified = true;
  let clinicalPreviewToggleVerified = true;
  if (document.querySelector('#portal-root') && window.innerWidth >= 1024) {
    document.querySelector('button[data-abac-view="isolated-role"]')?.click();
    document.querySelector('button[data-impersonate-id="north-admin"]')?.click();
    const beforeAllowRows = document.querySelectorAll('.allow-col .case-row').length;
    document.querySelector('#btn-add-case')?.click();
    const afterAllowRows = document.querySelectorAll('.allow-col .case-row').length;
    const allowVerdict = document.querySelector('#abac-last-verdict')?.textContent || '';
    clinicalPutItemAllowVerified = afterAllowRows === beforeAllowRows + 1 && allowVerdict.includes('HTTP 200 ALLOW');

    document.querySelector('button[data-mount-id="govcloud-enclave"]')?.click();
    document.querySelector('button[data-impersonate-id="gov-auditor"]')?.click();
    const beforeDenyRows = document.querySelectorAll('.allow-col .case-row').length;
    document.querySelector('#btn-add-case')?.click();
    const afterDenyRows = document.querySelectorAll('.allow-col .case-row').length;
    const denyVerdict = document.querySelector('#abac-last-verdict')?.textContent || '';
    clinicalPutItemDenyVerified = afterDenyRows === beforeDenyRows && denyVerdict.includes('403') && denyVerdict.includes('RBAC_ROLE_DENY');

    document.querySelector('button[data-mount-id="pr-142-qa"]')?.click();
    document.querySelector('#btn-unlock-preview')?.click();
    const unlockedVisible = Boolean(document.querySelector('#preview-unlocked-banner'));
    document.querySelector('#btn-lock-preview')?.click();
    const lockedRestored = Boolean(document.querySelector('#btn-unlock-preview')) && !document.querySelector('#preview-unlocked-banner');
    clinicalPreviewToggleVerified = unlockedVisible && lockedRestored;
  }

  let bioSlidersVerified = true;
  if (document.querySelector('#bio-root')) {
    const canvas = document.querySelector('#canvas-medical-slice');
    const ww = document.querySelector('#slider-ww');
    const wl = document.querySelector('#slider-wl');
    const z = document.querySelector('#slider-z');
    if (!canvas || !ww || !wl || !z) {
      bioSlidersVerified = false;
    } else {
      const hitOk = [ww, wl, z].every((el) => el.getBoundingClientRect().height >= 36);
      const px0 = canvas.toDataURL();
      ww.value = '8000';
      ww.dispatchEvent(new Event('input', { bubbles: true }));
      const px1 = canvas.toDataURL();
      const wwValOk = document.querySelector('#val-ww')?.textContent === '8000';

      wl.value = '0';
      wl.dispatchEvent(new Event('input', { bubbles: true }));
      const px2 = canvas.toDataURL();
      const wlZeroOk = document.querySelector('#val-wl')?.textContent === '0';

      wl.value = '26000';
      wl.dispatchEvent(new Event('input', { bubbles: true }));
      const pxMid = canvas.toDataURL();
      z.value = '0.96';
      z.dispatchEvent(new Event('input', { bubbles: true }));
      const px3 = canvas.toDataURL();
      const zValOk = document.querySelector('#val-z')?.textContent === '0.96';

      const sameNodes =
        document.querySelector('#slider-ww') === ww &&
        document.querySelector('#slider-wl') === wl &&
        document.querySelector('#slider-z') === z;
      bioSlidersVerified = hitOk && sameNodes && wwValOk && wlZeroOk && zValOk && px0 !== px1 && px1 !== px2 && pxMid !== px3;
    }
  }

  return {
    width: window.innerWidth,
    docOverflowPx,
    headMountedStyle,
    inlineRootStylesCount,
    clippedHeaderItems,
    headerOverlaps,
    topnavRowsSpreadPx,
    initialTheme,
    lightTheme,
    restoredTheme,
    darkBg,
    lightBg,
    restoredBg,
    heroLensUrlSynced,
    heroLensCalloutSynced,
    bottomRoleTabSynced,
    heroLensSyncedFromBottom,
    sliderSameNode,
    sliderModes,
    sliderWidths,
    clinicalPutItemAllowVerified,
    clinicalPutItemDenyVerified,
    clinicalPreviewToggleVerified,
    bioSlidersVerified,
  };
})()`;

async function runCdpHeaderThemeLensProbe(
  chrome: string,
  url: string,
  width: number,
  height: number,
): Promise<HeaderThemeLensSnapshot> {
  const proc = spawn(
    chrome,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--remote-debugging-port=0',
      `--window-size=${width},${height}`,
      'about:blank',
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] },
  );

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
    assert.ok(pageWsUrl, 'Expected DevTools page target WebSocket URL');

    const ws = new WebSocket(pageWsUrl);
    await new Promise<void>((resolve, reject) => {
      ws.addEventListener('open', () => resolve(), { once: true });
      ws.addEventListener('error', (e) => reject(e), { once: true });
    });

    let seq = 0;
    const pending = new Map<number, { resolve: (v: Record<string, unknown>) => void; reject: (e: Error) => void }>();
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data)) as { id?: number; result?: Record<string, unknown>; error?: { message: string } };
      if (typeof msg.id === 'number' && pending.has(msg.id)) {
        const p = pending.get(msg.id)!;
        pending.delete(msg.id);
        if (msg.error) p.reject(new Error(msg.error.message));
        else p.resolve(msg.result ?? {});
      }
    });

    const send = (method: string, params: Record<string, unknown> = {}): Promise<Record<string, unknown>> =>
      new Promise((resolve, reject) => {
        const id = ++seq;
        pending.set(id, { resolve, reject });
        ws.send(JSON.stringify({ id, method, params }));
      });

    await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: width < 640,
    });
    await send('Page.navigate', { url });

    for (let attempt = 0; attempt < 40; attempt += 1) {
      const readyRes = await send('Runtime.evaluate', {
        expression: `Boolean(document.querySelector('#theme-toggle') && document.querySelector('#role-perspectives'))`,
        returnByValue: true,
      });
      if ((readyRes['result'] as { value?: boolean } | undefined)?.value === true) break;
      await new Promise((r) => setTimeout(r, 150));
    }

    const res = await send('Runtime.evaluate', { expression: HEADER_THEME_LENS_EXPR, returnByValue: true });
    ws.close();
    const snap = (res['result'] as { value?: HeaderThemeLensSnapshot } | undefined)?.value;
    assert.ok(snap, 'Expected HeaderThemeLensSnapshot from headless Chrome');
    return snap;
  } finally {
    proc.kill('SIGKILL');
  }
}

describe('Live Headless Browser Subpath Routing & Hydration E2E (RFC-001 SHOULD Gate)', () => {
  it('should boot Clinical Portal and Defense Console behind subpath mounts, update real URL paths, verify live SHA-256, and survive deep-subpath reload with 0 asset 404s [SPEC-PERF-001]', async (t) => {
    const chrome = findChromeBinary();
    if (!chrome) {
      t.diagnostic('Headless Chrome unavailable on runner; skipping live browser DOM check.');
      return;
    }

    const { server, baseUrl, unexpected404s } = await startSubpathServer();
    try {
      const runChrome = async (urlPath: string, expectedText: string): Promise<string> => {
        let lastDom = '';
        for (let attempt = 0; attempt < 3; attempt += 1) {
          try {
            const { stdout } = await execFileAsync(
              chrome,
              [
                '--headless=new',
                '--disable-gpu',
                '--no-sandbox',
                '--disable-dev-shm-usage',
                '--virtual-time-budget=10000',
                '--dump-dom',
                `${baseUrl}${urlPath}`,
              ],
              { encoding: 'utf8', timeout: 25_000, maxBuffer: 4 * 1024 * 1024 },
            );
            lastDom = stdout;
            if (stdout.includes(expectedText)) return stdout;
          } catch (err: unknown) {
            const stdout = typeof (err as { stdout?: unknown }).stdout === 'string' ? (err as { stdout: string }).stdout : '';
            if (stdout) lastDom = stdout;
            if (stdout.includes(expectedText)) return stdout;
            if (attempt === 2) throw err;
          }
        }
        return lastDom;
      };

      const clinicalRootDom = await runChrome('/Build-Once-SPA-Platform/', '30-Second Guided Proof');
      assert.equal(clinicalRootDom.includes('Loading Regulated Build-Once Portal'), false, 'Clinical portal must not hang on boot placeholder');
      assert.ok(clinicalRootDom.includes('30-Second Guided Proof'), 'RFC-001 §10.6 Level 1: Cold-start 30-second walk-in strip must render');
      assert.ok(clinicalRootDom.includes('Sky-High Control-Plane Inventory'), 'RFC-001 §10.6 Level 1: Sky-High overview baseline must render populated');
      assert.ok(clinicalRootDom.includes('CASE-1042') && clinicalRootDom.includes('ATO-9001'), 'RFC-001 §10.6 Level 1: Populated non-empty initial records required');
      assert.ok(clinicalRootDom.includes('aria-selected="true" class="active"'), 'RFC-001 §10.6 Level 1: Active tab affordance must be highlighted');
      assert.ok(clinicalRootDom.includes('diff-fail') && clinicalRootDom.includes('diff-pass'), 'RFC-001 §10.6 Level 1: Before-vs-After contrast must render');
      assert.ok(clinicalRootDom.includes('/Build-Once-SPA-Platform/hospital-north/cases'), 'Clinical portal must push real subpath URL');
      assert.ok(/SHA-256:\s*[a-f0-9]{16}/.test(clinicalRootDom), 'Clinical portal must compute live browser Web Crypto SHA-256');
      assert.ok(clinicalRootDom.includes('404 Not Found'), 'Clinical portal live probe must prove unprefixed /assets/ fails with 404');

      const clinicalDeepDom = await runChrome('/Build-Once-SPA-Platform/clinic-west/cases', 'Westside Outpatient Clinic');
      assert.ok(clinicalDeepDom.includes('Westside Outpatient Clinic'), 'Deep subpath reload must hydrate matching Westside tenant');

      const defenseRootDom = await runChrome('/Build-Once-SPA-Platform/defense/', '30-Second Guided Proof');
      assert.equal(defenseRootDom.includes('Booting Air-Gapped Mission'), false, 'Defense console must not hang on boot placeholder');
      assert.ok(defenseRootDom.includes('30-Second Guided Proof'), 'RFC-001 §10.6 Level 1: Defense console cold-start strip must render');
      assert.ok(defenseRootDom.includes('Sky-High All-Enclave Matrix'), 'RFC-001 §10.6 Level 1: Sky-High 4-enclave matrix must render');
      assert.ok(defenseRootDom.includes('/Build-Once-SPA-Platform/defense/#/enclave/nipr-dev'), 'Defense console must push real enclave URL');
      assert.ok(defenseRootDom.includes('class="active" data-fmv-source="eo-daylight"'), 'Active FMV tab must highlight');
      assert.ok(/SHA-256:\s*[a-f0-9]{16}/.test(defenseRootDom), 'Defense console must compute live browser Web Crypto SHA-256');

      const defenseDeepDom = await runChrome('/Build-Once-SPA-Platform/defense/#/enclave/govcloud-stg', 'HTTP 403 Sovereign Preview Gate');
      assert.ok(defenseDeepDom.includes('HTTP 403 Sovereign Preview Gate'), 'Deep enclave reload must hydrate Sovereign PR preview gate');

      const financeRootDom = await runChrome('/Build-Once-SPA-Platform/finance/', 'Global Financial PnL');
      assert.equal(financeRootDom.includes('Loading Global Financial PnL'), false, 'Finance explorer must not hang on boot placeholder');
      assert.ok(financeRootDom.includes('30-Second Guided Proof'), 'Finance explorer cold-start strip must render');
      assert.ok(financeRootDom.includes('of 50,000 ('), 'Finance explorer must hydrate 50,000-row virtualized grid readout');
      assert.ok(financeRootDom.includes('id="canvas-intraday-pnl"') && financeRootDom.includes('id="canvas-calibration"'), 'Dual charts must render');
      assert.ok(/SHA-256:\s*[a-f0-9]{16}/.test(financeRootDom), 'Finance explorer must compute live browser Web Crypto SHA-256');
      assert.ok(financeRootDom.includes('404 Not Found'), 'Finance explorer live probe must prove unprefixed /assets/ fails with 404');

      const bioRootDom = await runChrome('/Build-Once-SPA-Platform/bio/', 'WebGL Bio-Imaging');
      assert.equal(bioRootDom.includes('Loading WebGL Bio-Imaging'), false, 'Bio-Imaging workbench must not hang on boot placeholder');
      assert.ok(bioRootDom.includes('Interactive Guided Tour'), 'Bio-Imaging Guided Walkthrough bar must render');
      assert.ok(bioRootDom.includes('id="canvas-medical-slice"') && bioRootDom.includes('id="canvas-dna-helix"'), 'Medical slice & 3D DNA helix canvases must render');
      assert.ok(bioRootDom.includes('100 KB → 25 KB (4.00×)'), 'Bio-Imaging 100K-bp 4.00x compression readout must render');
      assert.ok(bioRootDom.includes('Founder / CEO') && bioRootDom.includes('Academic / CS Researcher'), 'All 6 stakeholder role tabs must render');
      assert.ok(/SHA-256:\s*[a-f0-9]{16}/.test(bioRootDom), 'Bio-Imaging workbench must compute live browser Web Crypto SHA-256');
      assert.ok(bioRootDom.includes('404 Not Found'), 'Bio-Imaging live probe must prove unprefixed /assets/ fails with 404');

      assert.deepEqual(unexpected404s, [], `Expected 0 unexpected asset 404s, got: ${unexpected404s.join(', ')}`);
    } finally {
      await new Promise<void>((resolve) => {
        server.close(() => resolve());
      });
    }
  });

  it('should enforce 0px horizontal overflow at 390px/1280px, skip-to-content, zero emoji chrome, roving keyboard tablists, and Escape drawer focus restore [SPEC-VIS-001] [SPEC-INT-001]', async (t) => {
    const chrome = findChromeBinary();
    if (!chrome) {
      t.diagnostic('Headless Chrome unavailable on runner; skipping live CDP interaction check.');
      return;
    }

    const { server, baseUrl } = await startSubpathServer();
    try {
      const targets: Array<{ name: string; path: string; width: number; height: number }> = [
        {
          name: 'Clinical Portal (390px mobile)',
          path: '/Build-Once-SPA-Platform/',
          width: 390,
          height: 844,
        },
        {
          name: 'Clinical Portal (1280px desktop)',
          path: '/Build-Once-SPA-Platform/',
          width: 1280,
          height: 800,
        },
        {
          name: 'Defense Console (390px mobile)',
          path: '/Build-Once-SPA-Platform/defense/',
          width: 390,
          height: 844,
        },
        {
          name: 'Defense Console (1280px desktop)',
          path: '/Build-Once-SPA-Platform/defense/',
          width: 1280,
          height: 800,
        },
        {
          name: 'Financial PnL Explorer (390px mobile)',
          path: '/Build-Once-SPA-Platform/finance/',
          width: 390,
          height: 844,
        },
        {
          name: 'Financial PnL Explorer (1280px desktop)',
          path: '/Build-Once-SPA-Platform/finance/',
          width: 1280,
          height: 800,
        },
        {
          name: 'Bio-Imaging Workbench (390px mobile)',
          path: '/Build-Once-SPA-Platform/bio/',
          width: 390,
          height: 844,
        },
        {
          name: 'Bio-Imaging Workbench (1280px desktop)',
          path: '/Build-Once-SPA-Platform/bio/',
          width: 1280,
          height: 800,
        },
      ];

      for (const target of targets) {
        const res = await runCdpCraftProbe(chrome, `${baseUrl}${target.path}`, target.width, target.height);
        assert.ok(
          res.scrollWidth <= res.innerWidth,
          `${target.name}: expected zero horizontal overflow (scrollWidth=${res.scrollWidth} <= innerWidth=${res.innerWidth})`,
        );
        assert.equal(res.hasSkipLink, true, `${target.name}: skip-to-content link must render`);
        assert.deepEqual(res.emojiButtons, [], `${target.name}: product chrome buttons must contain zero emojis`);
        assert.equal(res.rovingNextActive, true, `${target.name}: ArrowRight must activate next tab with aria-selected=true`);
        assert.equal(res.rovingFocusRetained, true, `${target.name}: focus must stay on newly active tab after ArrowRight`);
        assert.equal(res.roleTabSwitched, true, `${target.name}: Role-Perspective CTO tab must switch cleanly`);
        assert.equal(res.sixthRoleSwitched, true, `${target.name}: 6th Role-Perspective (Academic/CS Researcher) tab must switch cleanly`);
        assert.equal(res.guidedTourPresent, true, `${target.name}: RFC-005 §2.5 Guided Walkthrough Quest Bar must render`);
        assert.equal(res.bioAllStepsVerified, true, `${target.name}: Bio-Imaging interactive tour steps must auto-check to All Steps Verified`);
        assert.equal(res.fmvCinemaHudVerified, true, `${target.name}: Defense FMV Cinema HUD (.viewport .fmv-hud, #btn-fs, #fmv-scrubber) must render inside .viewport with 0 overlaps or escapes`);
        assert.equal(res.dogfoodOpened, true, `${target.name}: Shift+D must open 4-Control Layout Dogfooding Drawer`);
        assert.equal(res.dogfoodSweepPassed, true, `${target.name}: 1-click Run 0->1 Sweep must report PASS with 0 leaks`);
        if (target.width <= 860) {
          assert.equal(res.drawerOpened, true, `${target.name}: mobile drawer must open cleanly`);
          assert.equal(res.drawerClosedOnEscape, true, `${target.name}: Escape must close mobile drawer`);
          assert.equal(res.drawerFocusRestored, true, `${target.name}: Escape must restore focus to mobile menu trigger`);
        }
      }
    } finally {
      await new Promise<void>((resolve) => {
        server.close(() => resolve());
      });
    }
  });

  it('should switch Display Matrix deterministically across bidirectional resize and enforce 0 box-containment leaks across 390px/768px/1280px and continuous 0..1 scale [SPEC-VIS-002] [SPEC-VIS-003]', async (t) => {
    const chrome = findChromeBinary();
    if (!chrome) {
      t.diagnostic('Headless Chrome unavailable on runner; skipping Display Matrix & box-containment CDP gate.');
      return;
    }

    const { server, baseUrl } = await startSubpathServer();
    try {
      const continuousSteps = [0, 0.25, 0.5, 0.75, 1].map((s) => ({
        width: scaleToContainerWidth(s),
        height: 844,
      }));
      const resizeSteps = [
        { width: 1280, height: 720 },
        { width: 390, height: 844 },
        { width: 1280, height: 720 },
        { width: 768, height: 900 },
        ...continuousSteps,
      ];

      const demos = [
        { name: 'Clinical Portal', path: '/Build-Once-SPA-Platform/' },
        { name: 'Defense Console', path: '/Build-Once-SPA-Platform/defense/' },
        { name: 'Financial PnL Explorer', path: '/Build-Once-SPA-Platform/finance/' },
        { name: 'Bio-Imaging Workbench', path: '/Build-Once-SPA-Platform/bio/' },
      ];

      for (const demo of demos) {
        const snaps = await runCdpResizeAndContainmentSuite(chrome, `${baseUrl}${demo.path}`, resizeSteps);
        assert.equal(snaps[0]?.layoutMode, 'desktop-standard', `${demo.name}: 1280px must start in desktop-standard`);
        assert.equal(snaps[0]?.layoutStrict, 'true', `${demo.name}: strictBinding flag must default to true`);
        assert.equal(snaps[0]?.layoutOverride, 'false', `${demo.name}: default automatic layout must not be overridden`);
        assert.equal(snaps[0]?.navToggleDisplay, 'none', `${demo.name}: mobile nav toggle hidden at 1280px`);

        assert.equal(snaps[1]?.layoutMode, 'mobile-compact', `${demo.name}: shrinking to 390px must switch to mobile-compact`);
        assert.notEqual(snaps[1]?.navToggleDisplay, 'none', `${demo.name}: mobile drawer trigger must be visible at 390px`);
        assert.equal(snaps[1]?.topnavDisplay, 'none', `${demo.name}: desktop topnav must collapse at 390px`);

        assert.equal(snaps[2]?.layoutMode, 'desktop-standard', `${demo.name}: widening back to 1280px must restore desktop-standard`);
        assert.equal(snaps[2]?.navToggleDisplay, 'none', `${demo.name}: mobile drawer trigger must hide again at 1280px`);

        assert.equal(snaps[3]?.layoutMode, 'tablet-split', `${demo.name}: 768px must resolve tablet-split`);

        for (const snap of snaps) {
          assert.equal(snap.docOverflowPx, 0, `${demo.name} @ ${snap.width}px: expected 0px horizontal doc overflow`);
          assert.deepEqual(
            snap.scrollOverflows,
            [],
            `${demo.name} @ ${snap.width}px: unexpected element horizontal scroll overflow: ${snap.scrollOverflows.join('; ')}`,
          );
          assert.deepEqual(
            snap.parentEscapes,
            [],
            `${demo.name} @ ${snap.width}px: child elements escaped parent box: ${snap.parentEscapes.join('; ')}`,
          );
          assert.deepEqual(
            snap.svgTextOverflows,
            [],
            `${demo.name} @ ${snap.width}px: SVG text overflowed rect: ${snap.svgTextOverflows.join('; ')}`,
          );
        }

        const overrideSnaps = await runCdpResizeAndContainmentSuite(
          chrome,
          `${baseUrl}${demo.path}?layout=mobile-compact`,
          [{ width: 1280, height: 720 }],
        );
        assert.equal(overrideSnaps[0]?.layoutMode, 'mobile-compact', `${demo.name}: ?layout=mobile-compact must override 1280px viewport`);
        assert.equal(overrideSnaps[0]?.layoutStrict, 'false', `${demo.name}: ?layout=mobile-compact must unlock strictBinding`);
        assert.equal(overrideSnaps[0]?.layoutOverride, 'true', `${demo.name}: ?layout=mobile-compact must mark data-layout-override=true`);
      }
    } finally {
      await new Promise<void>((resolve) => {
        server.close(() => resolve());
      });
    }
  });

  it('should ship Zero-FOUC critical CSS, fit single-row headers with 0 clipping, toggle Dark/Light theme, sync hero persona lens, and preserve #dogfood-scale mid-drag across all 4 demos [SPEC-VIS-004]', async (t) => {
    for (const [label, distDir] of [
      ['Clinical Portal', CLINICAL_DIST],
      ['Defense Console', DEFENSE_DIST],
      ['Financial PnL Explorer', FINANCE_DIST],
      ['Bio-Imaging Workbench', BIO_DIST],
    ] as const) {
      const builtHtml = await fsp.readFile(path.join(distDir, 'index.html'), 'utf8');
      assert.ok(builtHtml.includes('<style id="demo-critical-css">'), `${label}: built dist/index.html must include pre-JS <style id="demo-critical-css"> in <head>`);
      assert.ok(builtHtml.includes('#090a0f') && builtHtml.includes('#f8fafc'), `${label}: critical CSS must define dark (#090a0f) and light (#f8fafc) backgrounds`);
      assert.ok(builtHtml.includes('bos-demo-theme'), `${label}: built dist/index.html must include synchronous pre-JS theme resolver`);
    }

    const chrome = findChromeBinary();
    if (!chrome) {
      t.diagnostic('Headless Chrome unavailable on runner; skipping live header/theme/slider CDP gate.');
      return;
    }

    const { server, baseUrl } = await startSubpathServer();
    try {
      const demos = [
        { name: 'Clinical Portal', path: '/Build-Once-SPA-Platform/' },
        { name: 'Defense Console', path: '/Build-Once-SPA-Platform/defense/' },
        { name: 'Financial PnL Explorer', path: '/Build-Once-SPA-Platform/finance/' },
        { name: 'Bio-Imaging Workbench', path: '/Build-Once-SPA-Platform/bio/' },
      ];
      const viewports = [
        { width: 1280, height: 720 },
        { width: 1440, height: 900 },
        { width: 390, height: 844 },
      ];

      for (const demo of demos) {
        for (const vp of viewports) {
          const snap = await runCdpHeaderThemeLensProbe(chrome, `${baseUrl}${demo.path}`, vp.width, vp.height);
          assert.equal(snap.docOverflowPx, 0, `${demo.name} @ ${vp.width}px: expected 0px horizontal overflow`);
          assert.equal(snap.headMountedStyle, true, `${demo.name} @ ${vp.width}px: app stylesheet must mount in document.head`);
          assert.equal(snap.inlineRootStylesCount, 0, `${demo.name} @ ${vp.width}px: rootEl must contain 0 inline <style> tags`);
          assert.deepEqual(snap.clippedHeaderItems, [], `${demo.name} @ ${vp.width}px: header elements clipped: ${snap.clippedHeaderItems.join('; ')}`);
          assert.deepEqual(snap.headerOverlaps, [], `${demo.name} @ ${vp.width}px: header elements overlap: ${snap.headerOverlaps.join('; ')}`);
          if (vp.width >= 1280) {
            assert.ok(snap.topnavRowsSpreadPx <= 4, `${demo.name} @ ${vp.width}px: desktop topnav must stay on 1 single row (spread=${snap.topnavRowsSpreadPx}px)`);
          }

          assert.ok(snap.initialTheme === 'dark' || snap.initialTheme === 'light', `${demo.name} @ ${vp.width}px: initial data-theme must be dark or light (got ${String(snap.initialTheme)})`);
          const expectedToggled = snap.initialTheme === 'dark' ? 'light' : 'dark';
          assert.equal(snap.lightTheme, expectedToggled, `${demo.name} @ ${vp.width}px: clicking #theme-toggle must flip data-theme to ${expectedToggled}`);
          assert.notEqual(snap.lightBg, snap.darkBg, `${demo.name} @ ${vp.width}px: toggling theme must change computed body backgroundColor`);
          assert.equal(snap.restoredTheme, snap.initialTheme, `${demo.name} @ ${vp.width}px: clicking #theme-toggle again must restore ${snap.initialTheme} theme`);
          assert.equal(snap.restoredBg, snap.darkBg, `${demo.name} @ ${vp.width}px: restoring theme must restore initial body backgroundColor`);

          assert.equal(snap.heroLensUrlSynced, true, `${demo.name} @ ${vp.width}px: hero lens click must sync ?lens=cto`);
          assert.equal(snap.heroLensCalloutSynced, true, `${demo.name} @ ${vp.width}px: hero lens callout must update for CTO`);
          assert.equal(snap.bottomRoleTabSynced, true, `${demo.name} @ ${vp.width}px: bottom role tab must sync with hero lens`);
          assert.equal(snap.heroLensSyncedFromBottom, true, `${demo.name} @ ${vp.width}px: hero lens must sync when clicking bottom role tab`);

          if (vp.width >= 1024) {
            assert.equal(snap.sliderSameNode, true, `${demo.name} @ ${vp.width}px: #dogfood-scale must keep exact same DOM node across consecutive input events`);
            assert.deepEqual(snap.sliderModes, ['mobile-compact', 'desktop-standard', 'desktop-wide'], `${demo.name} @ ${vp.width}px: #dogfood-scale drag must update data-layout-mode live`);
            assert.deepEqual(snap.sliderWidths, ['480', '1120', '1760'], `${demo.name} @ ${vp.width}px: #dogfood-scale drag must update #dogfood-width live`);
            assert.equal(snap.clinicalPutItemAllowVerified, true, `${demo.name} @ ${vp.width}px: Clinical PutItem as Northshore Site Admin must render inline HTTP 200 ALLOW and increment visible rows`);
            assert.equal(snap.clinicalPutItemDenyVerified, true, `${demo.name} @ ${vp.width}px: Clinical PutItem as GovCloud Mission Auditor must render inline 403 RBAC_ROLE_DENY with unchanged rows`);
            assert.equal(snap.clinicalPreviewToggleVerified, true, `${demo.name} @ ${vp.width}px: Clinical PR preview gate must render #preview-unlocked-banner and restore #btn-unlock-preview on revoke`);
          }
          assert.equal(snap.bioSlidersVerified, true, `${demo.name} @ ${vp.width}px: Bio-Imaging WW/WL(incl. 0)/Z sliders must have >=36px hit height, preserve DOM nodes, and mutate rendered canvas pixels`);
        }
      }
    } finally {
      await new Promise<void>((resolve) => {
        server.close(() => resolve());
      });
    }
  });
});
