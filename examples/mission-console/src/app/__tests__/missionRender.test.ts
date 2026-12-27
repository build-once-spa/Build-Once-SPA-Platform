import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createInitialMissionProof, createInitialMissionState } from '../missionAppHelpers.ts';
import { renderMissionConsoleHtml } from '../missionRender.ts';

describe('examples/mission-console missionRender', () => {
  it('renders Sky-High matrix, FMV player, and enclave ROI sections', () => {
    const state = createInitialMissionState();
    const html = renderMissionConsoleHtml({
      enclave: state.enclave,
      enclaveViewMode: 'sky-high-matrix',
      boundaryVerdicts: [],
      resolvedBasePath: '/dev-nipr',
      browserPathname: '/dev-nipr/#/enclave/nipr-dev',
      assetUrl: '/dev-nipr/assets/mission-console.js',
      versionSha: 'sha-1234',
      networkProof: createInitialMissionProof(),
      previewUnlocked: false,
      activeSourceId: 'eo-daylight',
      activeClipLabel: state.activeClipLabel,
      isPlaying: false,
      markers: [],
      calcEnclaves: 4,
      calcReleasesPerMonth: 8,
    });

    assert.ok(html.includes('id="enclave-promotion"'));
    assert.ok(html.includes('id="fmv-console"'));
    assert.ok(html.includes('id="enclave-roi"'));
  });
});
