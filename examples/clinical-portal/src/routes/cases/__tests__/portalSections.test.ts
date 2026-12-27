import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createInitialPortalProof } from '#portal/app/portalAppHelpers';
import { INSTITUTION_MOUNTS } from '#portal/shared/data/portalData';
import {
  escapePortalHtml,
  renderCostModelSection,
  renderPortalTopbar,
  renderSubpathProofSection,
} from '../portalSections.ts';

describe('examples/clinical-portal portalSections', () => {
  it('escapes HTML and renders topbar, subpath proof, and cost calculator sections', () => {
    assert.equal(escapePortalHtml('<script>"x"&</script>'), '&lt;script&gt;&quot;x&quot;&amp;&lt;/script&gt;');
    assert.ok(renderPortalTopbar('Healthcare / HIPAA', false).includes('Healthcare / HIPAA'));

    const gatedMount = INSTITUTION_MOUNTS.find((m) => m.previewTokenRequired) ?? INSTITUTION_MOUNTS[0];
    assert.ok(gatedMount);
    const subpath = renderSubpathProofSection(
      gatedMount,
      false,
      '/pr-142-qa/cases',
      '/pr-142-qa/assets/clinical-portal.js',
      'deadbeef',
      createInitialPortalProof('/'),
    );
    assert.ok(subpath.includes('HTTP 403 Preview Gate Active'));
    assert.ok(renderCostModelSection(4, 10).includes('Private Cloud Edge'));
  });
});
