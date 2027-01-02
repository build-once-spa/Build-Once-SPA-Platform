import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DISPLAY_LAYOUT_MATRIX } from '#shared/display-matrix/index';
import { createInitialDogfoodState } from '../presets.ts';
import { renderDogfoodTriggerButton, renderLayoutDogfoodDrawer } from '../renderDrawer.ts';

describe('examples/shared layoutDogfood renderDrawer', () => {
  it('renders trigger button and 4-control drawer HTML in locked and unlocked states', () => {
    assert.ok(renderDogfoodTriggerButton(true).includes('aria-expanded="true"'));

    const state = createInitialDogfoodState();
    const lockedHtml = renderLayoutDogfoodDrawer(
      {
        ...DISPLAY_LAYOUT_MATRIX['desktop-standard'],
        strictBinding: true,
        isOverridden: false,
        overrideSource: 'none',
        effectiveWidthPx: 1280,
        scale01: 0.6,
      },
      state,
    );
    assert.ok(lockedHtml.includes('Strict Binding: ON'));
    assert.ok(lockedHtml.includes('hidden'));

    state.isOpen = true;
    const openHtml = renderLayoutDogfoodDrawer(
      {
        ...DISPLAY_LAYOUT_MATRIX['mobile-compact'],
        strictBinding: false,
        isOverridden: true,
        overrideSource: 'api',
        effectiveWidthPx: 390,
        scale01: 0.04,
      },
      state,
    );
    assert.ok(openHtml.includes('Strict Binding: OFF'));
  });
});
