import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createInitialMissionProof, createInitialMissionState } from '#mission/app/missionAppHelpers';
import type { MissionConsoleModel } from '#mission/routes/home/types';
import { renderFmvConsoleSection } from '../missionFmvRender.ts';

describe('examples/mission-console fmv missionFmvRender', () => {
  it('renders FMV player, sensor tabs, and empty state when local-file is unselected', () => {
    const state = createInitialMissionState();
    const vm: MissionConsoleModel = {
      enclave: state.enclave,
      enclaveViewMode: 'sky-high-matrix',
      boundaryVerdicts: [],
      resolvedBasePath: '/dev-nipr',
      browserPathname: '/dev-nipr',
      assetUrl: '/dev-nipr/assets/mission-console.js',
      versionSha: 'abc1234',
      networkProof: createInitialMissionProof(),
      previewUnlocked: false,
      activeSourceId: 'local-file',
      activeClipLabel: 'Local Flight-Test Video',
      hasLoadedLocalFile: false,
      isPlaying: false,
      markers: [],
      calcEnclaves: 4,
      calcReleasesPerMonth: 8,
    };
    const html = renderFmvConsoleSection(vm);

    assert.ok(html.includes('id="fmv-empty-state"'));
    assert.ok(html.includes('id="fmv-scrubber"'));
    assert.ok(html.includes('disabled aria-disabled="true"'));
  });
});
