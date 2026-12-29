import {
  isPackagedAppRuntime,
  normalizeBasePath,
  resolveBasePath,
} from './resolveBasePath.ts';
import type { AppRedirectOptions, StaticAssetOptions } from './types.ts';

const EXTERNAL_URL_PATTERN = /^(?:[a-zA-Z][a-zA-Z0-9+.-]*:|\/\/)/;

/**
 * Returns true if the URL is scheme-qualified (`https://`, `data:`, `blob:`, etc.)
 * or protocol-relative (`//cdn.example.com/...`) and therefore must not be prefixed.
 */
export const isExternalUrl = (url: string): boolean => {
  return EXTERNAL_URL_PATTERN.test(url.trim());
};

const splitPathSuffix = (raw: string): { pathPart: string; suffix: string } => {
  const match = /^([^?#]*)([?#].*)?$/.exec(raw);
  return {
    pathPart: match && match[1] ? match[1] : '',
    suffix: match && match[2] ? match[2] : '',
  };
};

/**
 * Resolves an unbundled static asset path (files in `public/`, favicons, runtime
 * scripts, manifests) against the active runtime base path.
 *
 * - Leaves external URLs (`https://`, `data:`, `//cdn...`) untouched.
 * - On packaged Smart TV apps (`file:`, `app:`, `widget:`), returns a relative
 *   `./<asset>` path so assets resolve inside the app package instead of `/`.
 * - Idempotent: will not double-prefix a path that already starts with `basePath`.
 * - Preserves query strings and fragments (`?v=1`, `#icon`).
 */
export const resolveStaticAssetUrl = (
  assetPath: string,
  options: StaticAssetOptions = {},
): string => {
  const trimmed = assetPath.trim();
  const packagedApp = isPackagedAppRuntime(options);

  if (!trimmed) {
    if (packagedApp) {
      return './';
    }
    return options.basePath !== undefined
      ? normalizeBasePath(options.basePath)
      : resolveBasePath(options);
  }

  if (isExternalUrl(trimmed)) {
    return trimmed;
  }

  const { pathPart, suffix } = splitPathSuffix(trimmed);
  const normalizedAsset = normalizeBasePath(pathPart);

  if (packagedApp) {
    const relativePath =
      normalizedAsset === '/' ? './' : `.${normalizedAsset}`;
    return `${relativePath}${suffix}`;
  }

  const basePath =
    options.basePath !== undefined
      ? normalizeBasePath(options.basePath)
      : resolveBasePath(options);

  if (basePath === '/') {
    return `${normalizedAsset}${suffix}`;
  }

  if (
    normalizedAsset === basePath ||
    normalizedAsset.startsWith(`${basePath}/`)
  ) {
    return `${normalizedAsset}${suffix}`;
  }

  if (normalizedAsset === '/') {
    return `${basePath}${suffix}`;
  }

  return `${basePath}${normalizedAsset}${suffix}`;
};

/**
 * Builds a safe application redirect URL (for full-page navigations such as
 * `/login` or `/session-expired`) anchored to the active runtime base path.
 *
 * On packaged Smart TV apps (`file:` / `app:`), generates a hash route (`#/...`)
 * unless an explicit external `origin` is provided.
 */
export const resolveAppRedirectUrl = (
  routePath: string,
  options: AppRedirectOptions = {},
): string => {
  const trimmed = routePath.trim();
  if (isExternalUrl(trimmed)) {
    return trimmed;
  }

  if (isPackagedAppRuntime(options) && !options.origin) {
    const { pathPart, suffix } = splitPathSuffix(trimmed || '/');
    const normalizedRoute = normalizeBasePath(pathPart);
    return `#${normalizedRoute}${suffix}`;
  }

  const resolvedProtocol = options.origin ? 'https:' : options.protocol;
  const resolvedPath = resolveStaticAssetUrl(trimmed || '/', {
    ...options,
    ...(resolvedProtocol !== undefined ? { protocol: resolvedProtocol } : {}),
  });

  if (options.origin) {
    const cleanOrigin = options.origin.trim().replace(/\/+$/, '');
    return `${cleanOrigin}${resolvedPath}`;
  }

  return resolvedPath;
};
