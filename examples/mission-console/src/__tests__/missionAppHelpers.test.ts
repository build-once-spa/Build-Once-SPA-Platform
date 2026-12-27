import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildMissionViewModel,
  createInitialMissionProof,
  createInitialMissionState,
  fetchMissionVersionSha,
  getDefaultEnclave,
  resolveMissionEnclaveUrls,
} from '../missionAppHelpers.ts';
import {
  createGuidedTourState,
  createInitialDogfoodState,
  resolveDisplayLayout,
} from '#shared';

describe('examples/mission-console missionAppHelpers', () => {
  it('builds view model, resolves enclave URLs, and fetches version.json', async () => {
    const def = getDefaultEnclave();
    const urls = resolveMissionEnclaveUrls(def);
    assert.ok(urls.simulatedBase.includes('/dev-nipr'));
    assert.ok(urls.assetUrl.includes('assets/mission-console.js'));

    const state = createInitialMissionState();
    const proof = createInitialMissionProof();
    const vm = buildMissionViewModel({
      state,
      realBasePath: '/',
      networkProof: proof,
      activeRole: 'staff',
      rolePerspectiveOpen: false,
      layout: resolveDisplayLayout({ clientClass: 'desktop', inputMode: 'pointer' }, { width: 1280, height: 800 }),
      dogfood: createInitialDogfoodState(),
      tour: createGuidedTourState(),
    });
    assert.equal(vm.enclave.id, def.id);

    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ commitSha: '1234567890', releaseId: 'ato-7' }), { status: 200 });
    try {
      const sha = await new Promise<string>((resolve) => {
        fetchMissionVersionSha('/', resolve);
      });
      assert.equal(sha, '12345678 (ato-7)');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
