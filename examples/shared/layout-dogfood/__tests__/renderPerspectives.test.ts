import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { renderRolePerspectiveSection } from '../renderPerspectives.ts';

describe('examples/shared layoutDogfood renderPerspectives', () => {
  it('renders escaped role perspective tabs, bullets, and metrics cards', () => {
    const html = renderRolePerspectiveSection(
      [
        {
          id: 'staff',
          label: 'Staff Eng',
          headline: 'Single SHA <artifact>',
          focusTag: 'Architecture',
          bullets: ['Zero rebuilds'],
          metrics: [{ label: 'Builds', value: '1', delta: '-90%' }],
        },
      ],
      'staff',
      'Perspectives',
      'Subtitle',
      true,
    );
    assert.ok(html.includes('Single SHA &lt;artifact&gt;'));
    assert.ok(html.includes('open'));
    assert.equal(renderRolePerspectiveSection([], 'staff', 'T', 'S'), '');
  });
});
