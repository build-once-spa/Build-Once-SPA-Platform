import { CANARY_DEFAULTS } from './canaryDefaults.ts';
import type { ViewerRequestFunctionOptions } from './types.ts';

const sanitizeSegment = (raw: string, fallback: string): string => {
  const cleaned = raw.trim().replace(/^\/+|\/+$/g, '');
  return /^[a-zA-Z0-9_-]+$/.test(cleaned) ? cleaned : fallback;
};

const normalizeReleasePath = (raw: string): string => {
  const cleaned = raw.trim().replace(/^\/+|\/+$/g, '');
  return cleaned ? `/${cleaned}` : '';
};

const isSubpathList = (
  value: readonly string[] | ViewerRequestFunctionOptions,
): value is readonly string[] => {
  return Array.isArray(value);
};

export const normalizeViewerRequestConfig = (
  input: readonly string[] | ViewerRequestFunctionOptions = [
    'previews',
    'releases',
  ],
) => {
  const options: ViewerRequestFunctionOptions = isSubpathList(input)
    ? { subpathRoots: input }
    : input;

  const rawRoots = options.subpathRoots ?? ['previews', 'releases'];
  const sanitizedRoots = rawRoots
    .map((root) => root.trim().replace(/^\/+|\/+$/g, ''))
    .filter((root) => /^[a-zA-Z0-9_-]+$/.test(root));
  const roots =
    sanitizedRoots.length > 0 ? sanitizedRoots : ['previews', 'releases'];

  const previewPrefix = sanitizeSegment(
    options.previewPrefix ?? 'previews',
    'previews',
  );

  const access = options.previewAccessControl;
  const accessConfig = access
    ? {
        enabled: true,
        previewPrefix,
        allowedTokens: Array.from(access.allowedTokens ?? []).filter(Boolean),
        allowedIps: Array.from(access.allowedIps ?? []).filter(Boolean),
        headerName: (access.headerName ?? 'x-preview-token').toLowerCase(),
        cookieName: access.cookieName ?? 'spa_preview_token',
        queryParamName: access.queryParamName ?? 'preview_token',
      }
    : { enabled: false };

  const canary = options.canary;
  const clampedRollout = canary
    ? Math.max(0, Math.min(100, Math.round(canary.rolloutPercentage)))
    : 0;
  const normalizedCanaryPath = canary
    ? normalizeReleasePath(canary.canaryReleasePath)
    : '';

  const canaryConfig =
    canary && normalizedCanaryPath
      ? {
          enabled: true,
          releasePath: normalizedCanaryPath,
          rolloutPercentage: clampedRollout,
          cookieName: canary.cookieName ?? CANARY_DEFAULTS.cookieName,
          queryParamName: canary.queryParamName ?? CANARY_DEFAULTS.queryParamName,
        }
      : { enabled: false };

  return { roots, accessConfig, canaryConfig };
};
