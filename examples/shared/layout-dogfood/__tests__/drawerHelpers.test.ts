import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DISPLAY_LAYOUT_MATRIX } from '#shared/display-matrix/index';
import { isEditableElement, patchDogfoodReadoutsInPlace } from '../drawerHelpers.ts';

describe('examples/shared layoutDogfood drawerHelpers', () => {
  it('returns false for non-DOM targets in isEditableElement and patches readout text in place', () => {
    assert.equal(isEditableElement(null), false);

    const nodes = new Map<string, { textContent: string; value?: string; classList: { toggle(): void }; setAttribute(): void }>();
    const fakeNode = {
      textContent: '',
      value: '',
      classList: { toggle: () => undefined },
      setAttribute: () => undefined,
    };
    nodes.set('[data-dogfood-readout="mode"]', { ...fakeNode });
    nodes.set('[data-dogfood-readout="width"]', { ...fakeNode });

    const fakeRoot = {
      querySelector: <T = Element>(sel: string) => (nodes.get(sel) ?? null) as T | null,
      querySelectorAll: () => [],
    };

    patchDogfoodReadoutsInPlace(
      fakeRoot,
      {
        ...DISPLAY_LAYOUT_MATRIX['desktop-standard'],
        strictBinding: false,
        isOverridden: true,
        overrideSource: 'scale',
        effectiveWidthPx: 1120,
        scale01: 0.5,
      },
      1120,
    );
    assert.equal(nodes.get('[data-dogfood-readout="mode"]')?.textContent, 'mode=desktop-standard');
    assert.equal(nodes.get('[data-dogfood-readout="width"]')?.textContent, 'width=1120px');
  });
});
