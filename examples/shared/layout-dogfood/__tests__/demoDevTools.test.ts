import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { renderDemoDevToolsDock } from '../demoDevTools.ts';

describe('demoDevTools', () => {
  it('renders progressive-disclosure <sbc-layout-inspector>, <sbc-devtools-overlay>, and <sbc-notification-center>', () => {
    const html = renderDemoDevToolsDock();
    assert.ok(html.includes('sbc-layout-inspector'));
    assert.ok(html.includes('sbc-devtools-overlay'));
    assert.ok(html.includes('sbc-notification-center'));
    assert.ok(html.includes('hide-trigger'));
  });
});
