/**
 * Normalizes a base path into a safe, canonical POSIX path:
 * - Always starts with `/`
 * - Collapses repeated slashes (`/foo//bar/` -> `/foo/bar`)
 * - Strips query strings and hashes
 * - Removes trailing slash except for root `'/'`
 * - Rejects full URLs and protocol-relative prefixes (`//...`) by falling back to `'/'`
 */
export const normalizeBasePath = (rawPath: string | null | undefined): string => {
  if (!rawPath) {
    return '/';
  }

  const trimmed = rawPath.trim();
  if (!trimmed || trimmed === '/') {
    return '/';
  }

  // Reject scheme-qualified URLs (e.g. https://evil.example/foo or javascript:...)
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    return '/';
  }

  // Strip query string and fragment if accidentally passed
  const withoutQueryOrHash = trimmed.split(/[?#]/, 1)[0] ?? '';
  if (!withoutQueryOrHash) {
    return '/';
  }

  // Reject protocol-relative inputs like //evil.example/path
  if (withoutQueryOrHash.startsWith('//')) {
    return '/';
  }

  const rawSegments = withoutQueryOrHash.split('/');
  const safeSegments: string[] = [];

  for (let i = 0; i < rawSegments.length; i += 1) {
    const segment = rawSegments[i];
    if (!segment || segment === '.') {
      continue;
    }
    if (segment === '..') {
      safeSegments.pop();
      continue;
    }
    safeSegments.push(segment);
  }

  if (safeSegments.length === 0) {
    return '/';
  }

  return `/${safeSegments.join('/')}`;
};

/**
 * Converts a normalized base path into the trailing-slash string required by
 * Webpack's `__webpack_public_path__` (`'/'`, `'/previews/pr-142/'`, or `'./'`
 * when running inside a packaged Smart TV app container).
 */
export const toPublicPath = (
  basePath: string,
  options: { packagedApp?: boolean } = {},
): string => {
  if (options.packagedApp) {
    return './';
  }
  const normalized = normalizeBasePath(basePath);
  return normalized === '/' ? '/' : `${normalized}/`;
};

/**
 * Converts a normalized base path into a router basename (`''` for root mount
 * or packaged app, `'/previews/pr-142'` for HTTP subpath mounts).
 */
export const toRouterBasename = (basePath: string): string => {
  const normalized = normalizeBasePath(basePath);
  return normalized === '/' ? '' : normalized;
};

/**
 * Strips the active base path prefix from a browser pathname to yield an
 * application-internal route path (always starting with `'/'`).
 */
export const stripBasePath = (pathname: string, basePath: string): string => {
  const normalizedPath = normalizeBasePath(pathname);
  const normalizedBase = normalizeBasePath(basePath);

  if (normalizedBase === '/') {
    return normalizedPath;
  }

  if (normalizedPath === normalizedBase) {
    return '/';
  }

  if (normalizedPath.startsWith(`${normalizedBase}/`)) {
    return normalizedPath.slice(normalizedBase.length);
  }

  return normalizedPath;
};
