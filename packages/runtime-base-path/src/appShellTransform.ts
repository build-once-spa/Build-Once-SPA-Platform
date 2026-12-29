import { buildBootShellStyleCss, renderZeroFlashBootShell } from './bootShell.ts';
import type { AppShellMode, AppShellTransformOptions } from './types.ts';

/** Supported `transformAppShellHtml` injection modes. */
export const APP_SHELL_MODES: readonly AppShellMode[] = ['prerender', 'delayed', 'canvas-only'];

const DEFAULT_STYLE_ID = 'build-once-app-shell-css';
const SAFE_ID_RE = /^[A-Za-z][A-Za-z0-9:._-]*$/;
const UNSAFE_HREF_RE = /^(?:javascript|vbscript|data):/i;
const THEME_PREPAINT_CSS = [
  'html, body { margin: 0; min-height: 100%; background: #090a0f; color: #f8fafc; font: 400 15px/1.6 -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", sans-serif; -webkit-font-smoothing: antialiased; }',
  'html[data-theme="light"], html[data-theme="light"] body { background: #f8fafc; color: #0f172a; }',
].join('\n');

const escapeAttr = (raw: string): string => {
  return raw.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
};

const resolveSafeId = (raw: string | undefined, fallback: string, label: string): string => {
  if (!raw) return fallback;
  const cleaned = raw.trim().replace(/^#/, '');
  if (!SAFE_ID_RE.test(cleaned)) {
    throw new Error(`Invalid ${label} "${raw}": expected a safe DOM id.`);
  }
  return cleaned;
};

const buildThemePrepaintScript = (storageKey?: string): string => {
  if (!storageKey || !storageKey.trim()) return '';
  const keyJson = JSON.stringify(storageKey.trim());
  return `<script>(function(){try{var s=localStorage.getItem(${keyJson});var t=s==='light'||s==='dark'?s:window.matchMedia&&window.matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';document.documentElement.setAttribute('data-theme',t);}catch(_e){document.documentElement.setAttribute('data-theme','dark');}})();</script>`;
};

const buildStyleBlock = (options: AppShellTransformOptions, rootId: string, styleId: string): string => {
  const chunks: string[] = [];

  if (options.mode === 'delayed' || options.mode === 'canvas-only') {
    chunks.push(THEME_PREPAINT_CSS);
  }

  if (options.mode === 'delayed') {
    chunks.push(
      `#${rootId}:not([data-layout-mode]) { min-height: 100vh; display: grid; place-items: center; padding: 1.5rem; text-align: center; font-weight: 500; }`,
      buildBootShellStyleCss(options.delayMs),
    );
  }

  if (options.criticalCss?.trim()) {
    chunks.push(options.criticalCss.trim());
  }

  return chunks.length > 0 ? `<style id="${escapeAttr(styleId)}">\n${chunks.join('\n')}\n</style>` : '';
};

const buildPreloadTags = (html: string, hrefs?: readonly string[]): string => {
  if (!hrefs || hrefs.length === 0) return '';

  const seen = new Set<string>();
  const tags: string[] = [];

  for (const raw of hrefs) {
    const href = raw.trim();
    if (!href || UNSAFE_HREF_RE.test(href) || seen.has(href)) continue;

    seen.add(href);
    const escaped = escapeAttr(href);
    if (html.includes(`href="${escaped}"`) || html.includes(`href='${escaped}'`)) continue;
    tags.push(`<link rel="modulepreload" href="${escaped}" />`);
  }

  return tags.join('\n');
};

const injectIntoHead = (html: string, headStart: string, headEnd: string): string => {
  let out = html;

  if (headStart) {
    out = /<head\b[^>]*>/i.test(out)
      ? out.replace(/<head\b[^>]*>/i, (m) => `${m}\n${headStart}`)
      : /<\/head>/i.test(out) ? out.replace(/<\/head>/i, `${headStart}\n</head>`) : `${headStart}\n${out}`;
  }

  if (headEnd) {
    out = /<\/head>/i.test(out)
      ? out.replace(/<\/head>/i, `${headEnd}\n</head>`)
      : /<body\b[^>]*>/i.test(out) ? out.replace(/<body\b[^>]*>/i, (m) => `${headEnd}\n${m}`) : `${headEnd}\n${out}`;
  }

  return out;
};

const injectIntoRoot = (html: string, rootId: string, markup: string): string => {
  const escapedId = rootId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const rootPattern = new RegExp(`(<([a-zA-Z][a-zA-Z0-9-]*)\\b[^>]*\\bid=["']${escapedId}["'][^>]*>)([\\s\\S]*?)(<\\/\\2>)`);

  if (rootPattern.test(html)) return html.replace(rootPattern, `$1${markup}$4`);
  if (/<\/body>/i.test(html)) return html.replace(/<\/body>/i, `<div id="${escapeAttr(rootId)}">${markup}</div>\n</body>`);

  throw new Error(`Cannot inject app shell: mount root "#${rootId}" and </body> tag are missing.`);
};

/**
 * Transforms an HTML document using one of three bundler-agnostic app-shell strategies:
 * `'prerender'` (0ms FCP HTML), `'delayed'` (180ms zero-flash shell), or `'canvas-only'` (theme pre-paint only).
 */
export const transformAppShellHtml = (html: string, options: AppShellTransformOptions): string => {
  if (typeof html !== 'string' || !html.trim()) throw new Error('transformAppShellHtml requires a non-empty HTML string.');
  if (!APP_SHELL_MODES.includes(options.mode)) throw new Error(`Unsupported app shell mode "${String(options.mode)}".`);

  const rootId = resolveSafeId(options.rootSelector, 'app', 'rootSelector');
  const styleId = resolveSafeId(options.styleId, DEFAULT_STYLE_ID, 'styleId');
  const themeScript = buildThemePrepaintScript(options.themeStorageKey);
  const styleBlock = buildStyleBlock(options, rootId, styleId);
  const preloadBlock = buildPreloadTags(html, options.modulePreloads);
  const out = injectIntoHead(html, [themeScript, styleBlock].filter(Boolean).join('\n'), preloadBlock);

  if (options.mode === 'prerender') {
    const prerenderHtml = options.prerenderHtml?.trim();
    if (!prerenderHtml) throw new Error('transformAppShellHtml requires non-empty prerenderHtml in "prerender" mode.');
    return injectIntoRoot(out, rootId, prerenderHtml);
  }

  if (options.mode === 'delayed') {
    return injectIntoRoot(out, rootId, renderZeroFlashBootShell({
      label: options.label ?? 'Application',
      ...(options.delayMs !== undefined ? { delayMs: options.delayMs } : {}),
      ...(options.accentColor !== undefined ? { accentColor: options.accentColor } : {}),
    }));
  }

  return out;
};
