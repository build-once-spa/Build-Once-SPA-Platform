import { detectReducedMotion, matchesMediaQuery } from '@openwebclient/ui-kit/platform';

export { matchesMediaQuery };

/** Returns true when the user or OS has enabled reduced-motion preferences. */
export const prefersReducedMotion = (): boolean => {
  return detectReducedMotion();
};

/** Returns true when the user or OS prefers a light color scheme. */
export const prefersLightColorScheme = (): boolean => {
  return matchesMediaQuery('(prefers-color-scheme: light)');
};

/** Returns true when the primary pointer device reports coarse (touch/remote) precision. */
export const hasCoarsePointer = (): boolean => {
  return matchesMediaQuery('(pointer: coarse)');
};
