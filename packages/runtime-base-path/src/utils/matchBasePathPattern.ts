import type { BasePathPattern, GlobalRuntimeLike } from '../types.ts';
import { normalizeBasePath } from './normalizeBasePath.ts';

export const matchBasePathPattern = (
  pathname: string,
  pattern: BasePathPattern,
): string | null => {
  if (typeof pattern === 'string') {
    const normalizedPrefix = normalizeBasePath(pattern);
    if (normalizedPrefix === '/') {
      return '/';
    }

    if (
      pathname === normalizedPrefix ||
      pathname.startsWith(`${normalizedPrefix}/`)
    ) {
      return normalizedPrefix;
    }

    return null;
  }

  const flags = pattern.flags.replace(/[gy]/g, '');
  const anchoredSource = pattern.source.startsWith('^')
    ? pattern.source
    : `^${pattern.source}`;
  const regex = new RegExp(anchoredSource, flags);
  const match = regex.exec(pathname);

  if (!match || !match[0]) {
    return null;
  }

  const matched = normalizeBasePath(match[0]);
  if (
    matched !== '/' &&
    pathname !== matched &&
    !pathname.startsWith(`${matched}/`)
  ) {
    return null;
  }

  return matched;
};

export const readMetaBasePath = (
  runtimeGlobal: GlobalRuntimeLike,
  metaTagName: string,
): string | null => {
  const doc = runtimeGlobal.document;
  if (!doc || typeof doc.querySelector !== 'function') {
    return null;
  }

  const meta = doc.querySelector(`meta[name="${metaTagName}"]`);
  const content = meta ? meta.getAttribute('content') : null;
  const trimmed = content ? content.trim() : '';
  return trimmed ? trimmed : null;
};
