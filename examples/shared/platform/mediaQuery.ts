import { detectReducedMotion, matchesMediaQuery } from '@openwebclient/ui-kit/platform';

export { matchesMediaQuery };

/** Returns true when the user or OS has enabled reduced-motion preferences. */
export function prefersReducedMotion(): boolean {
  return detectReducedMotion();
}

/** Returns true when the user or OS prefers a light color scheme. */
export function prefersLightColorScheme(): boolean {
  return matchesMediaQuery('(prefers-color-scheme: light)');
}

/** Returns true when the primary pointer device reports coarse (touch/remote) precision. */
export function hasCoarsePointer(): boolean {
  return matchesMediaQuery('(pointer: coarse)');
}
