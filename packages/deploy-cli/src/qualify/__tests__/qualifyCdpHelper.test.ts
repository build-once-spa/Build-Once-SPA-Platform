import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseQualifySnapshots } from '../qualifyCdpHelper.ts';

describe('qualifyCdpHelper', () => {
  it('validates and normalizes raw CDP probe payloads with safe defaults', () => {
    const parsed = parseQualifySnapshots({
      box: {
        viewport: { width: 1280, height: 800, documentScrollWidth: 1280 },
        elements: [{
          selector: 'button[0]',
          tagName: 'button',
          rect: {
            left: 10,
            top: 10,
            right: 50,
            bottom: 50,
            width: 40,
            height: 40,
          },
        }],
      },
      hydration: {
        cls: 0.02,
        footerTopSamples: [700, 700],
        overlays: [{
          selector: 'dialog[0]',
          visible: false,
          hasContent: true,
          width: 0,
          height: 0,
        }],
      },
      ux: {
        hasMainLandmark: true,
        hasSkipLink: false,
        bodyFontPx: 16,
        missingStates: ['empty', 'unknown-ignored'],
      },
    });

    assert.equal(parsed.box.viewport.width, 1280);
    assert.equal(parsed.box.elements.length, 1);
    assert.equal(parsed.hydration.cls, 0.02);
    assert.equal(parsed.hydration.overlays.length, 1);
    assert.equal(parsed.ux.hasMainLandmark, true);
    assert.equal(parsed.ux.hasSkipLink, false);
    assert.deepEqual(parsed.ux.missingStates, ['empty']);
  });
});
