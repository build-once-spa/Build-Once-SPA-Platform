import { buildBootShellStyleCss } from '../bootShell.ts';
import { APP_SHELL_MODE } from '../constants/appShellConstants.ts';
import type { AppShellTransformOptions } from '../types.ts';

const SAFE_ID_RE = /^[A-Za-z][A-Za-z0-9:._-]*$/;
const SAFE_NONCE_RE = /^[A-Za-z0-9+/_=-]+$/;
const UNSAFE_HREF_RE = /^(?:javascript|vbscript|data):/i;
const THEME_PREPAINT_CSS = [
  'html, body { margin: 0; min-height: 100%; background: #090a0f; color: #f8fafc; font: 400 15px/1.6 -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", sans-serif; -webkit-font-smoothing: antialiased; }',
  'html[data-theme="light"], html[data-theme="light"] body { background: #f8fafc; color: #0f172a; }',
].join('\n');

export const escapeAttr = (raw: string): string => {
  return raw.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
};

export const resolveSafeId = (raw: string | undefined, fallback: string, label: string): string => {
  if (!raw) return fallback;
  const cleaned = raw.trim().replace(/^#/, '');
  if (!SAFE_ID_RE.test(cleaned)) {
    throw new Error(`Invalid ${label} "${raw}": expected a safe DOM id.`);
  }
  return cleaned;
};

const resolveSafeNonce = (raw: string | undefined): string => {
  if (raw === undefined) return '';
  const cleaned = raw.trim();
  if (!cleaned) return '';
  if (!SAFE_NONCE_RE.test(cleaned)) {
    throw new Error(`Invalid cspNonce "${raw}": expected base64/alphanumeric nonce characters.`);
  }
  return cleaned;
};

const buildThemePrepaintScript = (storageKey?: string, nonce?: string): string => {
  if (!storageKey || !storageKey.trim()) return '';
  const keyJson = JSON.stringify(storageKey.trim());
  const nonceAttr = nonce ? ` nonce="${escapeAttr(nonce)}"` : '';
  return `<script${nonceAttr}>(function(){try{var s=localStorage.getItem(${keyJson});var t=s==='light'||s==='dark'?s:window.matchMedia&&window.matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';document.documentElement.setAttribute('data-theme',t);}catch(_e){document.documentElement.setAttribute('data-theme','dark');}})();</script>`;
};

const buildStyleBlock = (
  options: AppShellTransformOptions,
  rootId: string,
  styleId: string,
  nonce?: string,
): string => {
  const chunks: string[] = [];

  if (options.mode === APP_SHELL_MODE.DELAYED || options.mode === APP_SHELL_MODE.CANVAS_ONLY) {
    chunks.push(THEME_PREPAINT_CSS);
  }

  if (options.mode === APP_SHELL_MODE.DELAYED) {
    chunks.push(
      `#${rootId}:not([data-layout-mode]) { min-height: 100vh; display: grid; place-items: center; padding: 1.5rem; text-align: center; font-weight: 500; }`,
      buildBootShellStyleCss(options.delayMs),
    );
  }

  if (options.criticalCss?.trim()) {
    chunks.push(options.criticalCss.trim());
  }

  if (chunks.length === 0) return '';
  const nonceAttr = nonce ? ` nonce="${escapeAttr(nonce)}"` : '';
  return `<style id="${escapeAttr(styleId)}"${nonceAttr}>\n${chunks.join('\n')}\n</style>`;
};

const buildManifestTag = (
  html: string,
  manifestHref?: string,
  crossOrigin?: 'anonymous' | 'use-credentials',
): string => {
  if (!manifestHref) return '';
  const href = manifestHref.trim();
  if (!href || UNSAFE_HREF_RE.test(href)) return '';

  const escaped = escapeAttr(href);
  if (html.includes(`href="${escaped}"`) || html.includes(`href='${escaped}'`)) return '';

  const crossOriginAttr = crossOrigin ? ` crossorigin="${escapeAttr(crossOrigin)}"` : '';
  return `<link rel="manifest" href="${escaped}"${crossOriginAttr} />`;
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

/** Builds sanitized `<head>` start/end fragments for `transformAppShellHtml`. */
export const buildAppShellHeadFragments = (
  html: string,
  options: AppShellTransformOptions,
  rootId: string,
  styleId: string,
): { readonly headStart: string; readonly headEnd: string } => {
  const nonce = resolveSafeNonce(options.cspNonce);
  const themeScript = buildThemePrepaintScript(options.themeStorageKey, nonce);
  const styleBlock = buildStyleBlock(options, rootId, styleId, nonce);
  const manifestTag = buildManifestTag(html, options.manifestHref, options.manifestCrossOrigin);
  const preloadBlock = buildPreloadTags(html, options.modulePreloads);

  return {
    headStart: [themeScript, styleBlock].filter(Boolean).join('\n'),
    headEnd: [manifestTag, preloadBlock].filter(Boolean).join('\n'),
  };
};
