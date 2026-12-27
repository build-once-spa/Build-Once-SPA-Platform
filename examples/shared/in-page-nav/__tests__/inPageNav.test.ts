import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  bindInPageSectionNav,
  type InPageNavAnchorLike,
  type InPageNavElementLike,
  type InPageNavRootLike,
} from '../inPageNav.ts';

describe('examples/shared inPageNav', () => {
  it('intercepts #section clicks, closes mobile drawer, opens ancestor <details>, and syncs aria-current', () => {
    let clickHandler: ((ev: { preventDefault(): void }) => void) | undefined;
    let ariaCurrent: string | null = null;
    const detailsEl: InPageNavElementLike = { tagName: 'details', open: false };
    const targetEl: InPageNavElementLike = {
      tagName: 'section',
      parentElement: detailsEl,
      scrollIntoView: () => undefined,
      focus: () => undefined,
      hasAttribute: () => false,
      setAttribute: () => undefined,
    };
    const link: InPageNavAnchorLike = {
      getAttribute: () => '#sec-1',
      setAttribute: (_n, val) => { ariaCurrent = val; },
      removeAttribute: () => { ariaCurrent = null; },
      addEventListener: (_t, fn) => { clickHandler = fn; },
      classList: { toggle: () => undefined },
    };
    const root: InPageNavRootLike = {
      querySelector: (sel) => (sel === '#sec-1' ? targetEl : null),
      querySelectorAll: () => [link],
    };

    bindInPageSectionNav(root);
    let prevented = false;
    clickHandler?.({ preventDefault: () => { prevented = true; } });
    assert.equal(prevented, true);
    assert.equal(detailsEl.open, true);
    assert.equal(ariaCurrent, 'location');
  });
});
