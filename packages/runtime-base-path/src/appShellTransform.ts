import { renderZeroFlashBootShell } from './bootShell.ts';
import { APP_SHELL_MODE } from './constants/appShellConstants.ts';
import type { AppShellMode, AppShellTransformOptions } from './types.ts';
import {
  buildAppShellHeadFragments,
  escapeAttr,
  resolveSafeId,
} from './utils/appShellHeadTags.ts';

/** Supported `transformAppShellHtml` injection modes. */
export const APP_SHELL_MODES: readonly AppShellMode[] = Object.values(APP_SHELL_MODE);

const DEFAULT_STYLE_ID = 'build-once-app-shell-css';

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
  const { headStart, headEnd } = buildAppShellHeadFragments(html, options, rootId, styleId);
  const out = injectIntoHead(html, headStart, headEnd);

  if (options.mode === APP_SHELL_MODE.PRERENDER) {
    const prerenderHtml = options.prerenderHtml?.trim();
    if (!prerenderHtml) throw new Error('transformAppShellHtml requires non-empty prerenderHtml in "prerender" mode.');
    return injectIntoRoot(out, rootId, prerenderHtml);
  }

  if (options.mode === APP_SHELL_MODE.DELAYED) {
    return injectIntoRoot(out, rootId, renderZeroFlashBootShell({
      label: options.label ?? 'Application',
      ...(options.delayMs !== undefined ? { delayMs: options.delayMs } : {}),
      ...(options.accentColor !== undefined ? { accentColor: options.accentColor } : {}),
    }));
  }

  return out;
};
