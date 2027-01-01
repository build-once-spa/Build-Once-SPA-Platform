/** Supported Vite `renderBuiltUrl` host asset types. */
export const VITE_HOST_TYPE = Object.freeze({
  JS: 'js',
  CSS: 'css',
  HTML: 'html',
} as const);

export type ViteHostType = (typeof VITE_HOST_TYPE)[keyof typeof VITE_HOST_TYPE];

const VITE_HOST_TYPE_SET = new Set<string>(Object.values(VITE_HOST_TYPE));

/** Type guard for `ViteHostType`. */
export const isViteHostType = (value: unknown): value is ViteHostType =>
  typeof value === 'string' && VITE_HOST_TYPE_SET.has(value);

/** Supported Vite `renderBuiltUrl` asset origin types. */
export const VITE_BUILT_URL_TYPE = Object.freeze({
  PUBLIC: 'public',
  ASSET: 'asset',
} as const);

export type ViteBuiltUrlType = (typeof VITE_BUILT_URL_TYPE)[keyof typeof VITE_BUILT_URL_TYPE];

const VITE_BUILT_URL_TYPE_SET = new Set<string>(Object.values(VITE_BUILT_URL_TYPE));

/** Type guard for `ViteBuiltUrlType`. */
export const isViteBuiltUrlType = (value: unknown): value is ViteBuiltUrlType =>
  typeof value === 'string' && VITE_BUILT_URL_TYPE_SET.has(value);
