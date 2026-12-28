import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildBoxContainmentEvalExpression,
  evaluateBoxContainment,
  probeBoxContainment,
} from '../boxContainmentProbe.ts';

describe('browser/boxContainmentProbe', () => {
  it('passes contained elements without horizontal overflow and generates browser eval script', async () => {
    const report = await probeBoxContainment({
      snapshot: {
        viewport: { width: 1280, height: 720, documentScrollWidth: 1280 },
        elements: [
          {
            selector: 'button#save[0]',
            tagName: 'button',
            rect: { left: 20, top: 20, right: 120, bottom: 56, width: 100, height: 36 },
            containerRect: { left: 0, top: 0, right: 400, bottom: 200, width: 400, height: 200 },
            scrollWidth: 100,
            clientWidth: 100,
          },
          {
            selector: 'button#hidden[1]',
            rect: { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 },
          },
        ],
      },
    });

    assert.equal(report.ok, true);
    assert.equal(report.checkedCount, 1);
    assert.equal(report.violations.length, 0);

    const expr = buildBoxContainmentEvalExpression(['button', '[role="tab"]']);
    assert.match(expr, /documentScrollWidth/);
    assert.match(expr, /getBoundingClientRect/);
  });

  it('detects document overflow, viewport overflow, container clip, and element scroll overflow', async () => {
    const report = evaluateBoxContainment({
      viewport: { width: 390, height: 844, documentScrollWidth: 440 },
      elements: [
        {
          selector: 'nav#tabs[0]',
          rect: { left: 10, top: 10, right: 410, bottom: 50, width: 400, height: 40 },
          containerRect: { left: 0, top: 0, right: 360, bottom: 100, width: 360, height: 100 },
          scrollWidth: 460,
          clientWidth: 360,
        },
      ],
    });

    assert.equal(report.ok, false);
    const kinds = new Set(report.violations.map((v) => v.kind));
    assert.ok(kinds.has('document-overflow'));
    assert.ok(kinds.has('viewport-overflow'));
    assert.ok(kinds.has('container-clip'));
    assert.ok(kinds.has('element-overflow'));

    await assert.rejects(() => probeBoxContainment({}), /requires either a geometry snapshot/);
  });
});
