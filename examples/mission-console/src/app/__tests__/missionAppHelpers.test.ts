import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildMissionViewModel,
  createInitialMissionProof,
  createInitialMissionState,
  ensureInitialEnclaveRoute,
  fetchMissionVersionSha,
  getDefaultEnclave,
  resolveMissionEnclaveUrls,
} from '../missionAppHelpers.ts';
import { createMissionRouter } from '../missionRouter.ts';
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

  it('stamps the initial enclave route through the shared hash router only when missing', () => {
    const replaced: Array<string | URL | null | undefined> = [];
    const location = {
      protocol: 'https:',
      pathname: '/defense/',
      search: '',
      hash: '',
    };
    const router = createMissionRouter({
      runtimeGlobal: {
        __BUILD_ONCE_BASE_PATH__: '/defense',
        location,
        history: {
          replaceState: (_data, _unused, url) => {
            replaced.push(url);
            if (typeof url === 'string') {
              const hashIndex = url.indexOf('#');
              location.hash = hashIndex >= 0 ? url.slice(hashIndex) : '';
            }
          },
        },
      },
    });

    ensureInitialEnclaveRoute('/defense', 'nipr-dev', router);
    assert.deepEqual(replaced, ['/defense/#/enclave/nipr-dev']);
    assert.equal(router.getCurrent().path, '/enclave/nipr-dev');

    ensureInitialEnclaveRoute('/defense', 'nipr-dev', router);
    assert.equal(replaced.length, 1);
  });
});
