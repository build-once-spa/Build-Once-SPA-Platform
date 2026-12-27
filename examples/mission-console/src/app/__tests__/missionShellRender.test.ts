import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createInitialMissionProof, createInitialMissionState } from '../missionAppHelpers.ts';
import {
  MISSION_TOUR_STEPS,
  renderEnclavePromotionSection,
  renderMissionTopbar,
} from '../missionShellRender.ts';

describe('examples/mission-console missionShellRender', () => {
  it('renders mission topbar, tour steps, and enclave promotion section', () => {
    assert.ok(MISSION_TOUR_STEPS.length >= 3);
    assert.ok(renderMissionTopbar(false).includes('Sovereign Enclave &amp; FMV'));

    const state = createInitialMissionState();
    const html = renderEnclavePromotionSection(
      {
        enclave: state.enclave,
        enclaveViewMode: 'sky-high-matrix',
        boundaryVerdicts: [],
        resolvedBasePath: '/dev-nipr',
        browserPathname: '/dev-nipr',
        assetUrl: '/dev-nipr/assets/mission-console.js',
        versionSha: 'abc1234',
        networkProof: createInitialMissionProof(),
        previewUnlocked: false,
        activeSourceId: 'eo-daylight',
        activeClipLabel: state.activeClipLabel,
        isPlaying: false,
        markers: [],
        calcEnclaves: 4,
        calcReleasesPerMonth: 8,
      },
      true,
      false,
    );
    assert.ok(html.includes('btn-audit-all-enclaves'));
  });
});
