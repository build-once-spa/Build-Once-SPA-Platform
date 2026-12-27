/** Evaluates a CSS media query safely in browser and SSR/Node environments. */
export function matchesMediaQuery(query: string): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia(query).matches;
}

/** Returns true when the user or OS has enabled reduced-motion preferences. */
export function prefersReducedMotion(): boolean {
  return matchesMediaQuery('(prefers-reduced-motion: reduce)');
}

/** Returns true when the user or OS prefers a light color scheme. */
export function prefersLightColorScheme(): boolean {
  return matchesMediaQuery('(prefers-color-scheme: light)');
}

/** Returns true when the primary pointer device reports coarse (touch/remote) precision. */
export function hasCoarsePointer(): boolean {
  return matchesMediaQuery('(pointer: coarse)');
}
