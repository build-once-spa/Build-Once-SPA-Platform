import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildMissionEnclaveHref, createMissionRouter, MISSION_ROUTES } from '../missionRouter.ts';

describe('examples/mission-console missionRouter', () => {
  it('exposes hash routes, resolves enclave URLs, and matches enclave params', () => {
    assert.equal(MISSION_ROUTES.length, 3);
    assert.equal(buildMissionEnclaveHref('nipr-dev', { override: '/' }), '/#/enclave/nipr-dev');
    assert.equal(buildMissionEnclaveHref('airgap-scif', { override: '/defense/' }), '/defense/#/enclave/airgap-scif');

    const router = createMissionRouter({
      runtimeGlobal: {
        location: {
          protocol: 'https:',
          pathname: '/defense/',
          hash: '#/enclave/govcloud-stg?mode=audit',
        },
      },
    });
    assert.equal(router.historyMode, 'hash');
    const current = router.resolveCurrent();
    assert.equal(current.path, '/enclave/govcloud-stg');
    assert.equal(current.matched?.view, 'single-enclave');
    assert.equal(current.params['id'], 'govcloud-stg');
    assert.equal(current.query['mode'], 'audit');
    assert.equal(router.resolveHref('/enclave/nipr-dev'), '/#/enclave/nipr-dev');
  });
});
