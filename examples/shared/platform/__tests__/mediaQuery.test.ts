import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  matchesMediaQuery,
  prefersLightColorScheme,
  prefersReducedMotion,
  hasCoarsePointer,
} from '../mediaQuery.ts';

describe('examples/shared platform mediaQuery', () => {
  it('returns false safely in Node/SSR environments without window.matchMedia', () => {
    assert.equal(matchesMediaQuery('(prefers-reduced-motion: reduce)'), false);
    assert.equal(prefersReducedMotion(), false);
    assert.equal(prefersLightColorScheme(), false);
    assert.equal(hasCoarsePointer(), false);
  });
});
