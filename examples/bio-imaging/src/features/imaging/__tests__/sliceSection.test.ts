import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createDefaultSliceSettings } from '#bio/app/bioAppHelpers';
import { escapeBioHtml, renderSliceViewerSection } from '../sliceSection.ts';

describe('examples/bio-imaging sections sliceSection', () => {
  it('escapes HTML entities and renders slice viewer controls for active renderer backend', () => {
    assert.equal(escapeBioHtml('<script>"x"</script>'), '&lt;script&gt;&quot;x&quot;&lt;/script&gt;');
    const html = renderSliceViewerSection(createDefaultSliceSettings(), 'canvas-2d');
    assert.ok(html.includes('Canvas 2D Fallback'));
    assert.ok(html.includes('data-lut-mode="viridis"'));
  });
});
