import { DEFAULT_META_TAG_NAME, DEFAULT_MOUNT_PATTERNS, PACKAGED_APP_PROTOCOLS } from './constants/basePathConstants.ts';
import type {
  ResolveBasePathOptions,
  RuntimeBasePathSnapshot,
} from './types.ts';
import { getSafeRuntimeGlobal } from './utils/getSafeRuntimeGlobal.ts';
import { isPackagedAppProtocol, isPackagedAppRuntime } from './utils/isPackagedAppProtocol.ts';
import { matchBasePathPattern, readMetaBasePath } from './utils/matchBasePathPattern.ts';
import {
  normalizeBasePath,
  stripBasePath,
  toPublicPath,
  toRouterBasename,
} from './utils/normalizeBasePath.ts';

export {
  DEFAULT_MOUNT_PATTERNS,
  PACKAGED_APP_PROTOCOLS,
  getSafeRuntimeGlobal,
  isPackagedAppProtocol,
  isPackagedAppRuntime,
  normalizeBasePath,
  stripBasePath,
  toPublicPath,
  toRouterBasename,
};

/**
 * Resolves the active SPA mount base path at runtime so a single immutable build
 * can serve cleanly from `/`, any subpath (`/previews/pr-142`, `/partner-a/app`),
 * or a packaged Smart TV bundle (`file://`, `app://`).
 *
 * Resolution precedence:
 * 1. `options.override`
 * 2. `runtimeGlobal.__BUILD_ONCE_BASE_PATH__`
 * 3. `<meta name="app-base-path" content="...">`
 * 4. Packaged app check (`file:`, `app:`, `widget:`, etc. -> returns `'/'`)
 * 5. First matching entry in `options.mountPatterns` against `pathname`
 * 6. `options.defaultBasePath` (defaults to `'/'`)
 */
export const resolveBasePath = (options: ResolveBasePathOptions = {}): string => {
  const runtimeGlobal = getSafeRuntimeGlobal(options.runtimeGlobal);

  if (options.override !== undefined) {
    return normalizeBasePath(options.override);
  }

  const globalOverride = runtimeGlobal.__BUILD_ONCE_BASE_PATH__;
  if (typeof globalOverride === 'string' && globalOverride.trim().length > 0) {
    return normalizeBasePath(globalOverride);
  }

  const metaTagName = options.metaTagName ?? DEFAULT_META_TAG_NAME;
  const metaBasePath = readMetaBasePath(runtimeGlobal, metaTagName);
  if (metaBasePath !== null) {
    return normalizeBasePath(metaBasePath);
  }

  if (isPackagedAppRuntime(options)) {
    return '/';
  }

  const rawPathname =
    options.pathname ??
    (runtimeGlobal.location ? runtimeGlobal.location.pathname : undefined) ??
    '/';
  const pathname = normalizeBasePath(rawPathname);
  const patterns = options.mountPatterns ?? DEFAULT_MOUNT_PATTERNS;

  for (let i = 0; i < patterns.length; i += 1) {
    const pattern = patterns[i];
    if (pattern === undefined) {
      continue;
    }
    const matched = matchBasePathPattern(pathname, pattern);
    if (matched !== null) {
      return matched;
    }
  }

  return normalizeBasePath(options.defaultBasePath ?? '/');
};

/**
 * Convenience helper returning basePath, Webpack publicPath, router basename,
 * and packaged-app detection together.
 */
export const getRuntimeBasePathSnapshot = (
  options: ResolveBasePathOptions = {},
): RuntimeBasePathSnapshot => {
  const isPackagedApp = isPackagedAppRuntime(options);
  const basePath = resolveBasePath(options);
  return {
    basePath,
    publicPath: toPublicPath(basePath, { packagedApp: isPackagedApp }),
    routerBasename: isPackagedApp ? '' : toRouterBasename(basePath),
    isPackagedApp,
  };
};
