/** Supported Vite HTML tag injection positions. */
export const VITE_HTML_INJECT_TO = Object.freeze({
  HEAD: 'head',
  BODY: 'body',
  HEAD_PREPEND: 'head-prepend',
  BODY_PREPEND: 'body-prepend',
} as const);

export type ViteHtmlInjectTo = (typeof VITE_HTML_INJECT_TO)[keyof typeof VITE_HTML_INJECT_TO];

const VITE_HTML_INJECT_TO_SET = new Set<string>(Object.values(VITE_HTML_INJECT_TO));

/** Type guard for `ViteHtmlInjectTo`. */
export const isViteHtmlInjectTo = (value: unknown): value is ViteHtmlInjectTo =>
  typeof value === 'string' && VITE_HTML_INJECT_TO_SET.has(value);

/** Supported Vite plugin enforcement phases. */
export const VITE_PLUGIN_ENFORCE = Object.freeze({
  PRE: 'pre',
  POST: 'post',
} as const);

export type VitePluginEnforce = (typeof VITE_PLUGIN_ENFORCE)[keyof typeof VITE_PLUGIN_ENFORCE];

const VITE_PLUGIN_ENFORCE_SET = new Set<string>(Object.values(VITE_PLUGIN_ENFORCE));

/** Type guard for `VitePluginEnforce`. */
export const isVitePluginEnforce = (value: unknown): value is VitePluginEnforce =>
  typeof value === 'string' && VITE_PLUGIN_ENFORCE_SET.has(value);
