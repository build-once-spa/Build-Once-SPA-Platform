import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { runAllEnclaveBoundaryAudit } from '#mission/features/enclave-audit/enclaveAudit';
import { createInitialMissionProof, createInitialMissionState } from '#mission/app/missionAppHelpers';
import type { MissionConsoleModel } from '../types.ts';
import {
  escapeMissionHtml,
  renderBoundaryVerdicts,
  renderRoiSection,
  renderSkyHighEnclaveMatrix,
} from '../missionSections.ts';

describe('examples/mission-console missionSections', () => {
  it('escapes HTML and renders Sky-High matrix, boundary verdicts, and ROI breakdown', () => {
    assert.equal(escapeMissionHtml('<img "x"&>'), '&lt;img &quot;x&quot;&amp;&gt;');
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
      activeSourceId: 'eo-daylight',
      activeClipLabel: state.activeClipLabel,
      isPlaying: false,
      markers: [],
      calcEnclaves: 4,
      calcReleasesPerMonth: 8,
    };

    assert.ok(renderSkyHighEnclaveMatrix(vm).includes('Isolate &amp; Inspect Enclave'));
    assert.equal(renderBoundaryVerdicts([]), '');

    const audit = runAllEnclaveBoundaryAudit(false);
    assert.ok(renderBoundaryVerdicts(audit.verdicts, 'sha256').includes('ALL CHECKS PASSED'));
    assert.ok(renderRoiSection(vm).includes('288 rebuilds/yr avoided'));
  });
});
