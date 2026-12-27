import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  bindMissionEnclaveActions,
  bindRoiCalculator,
  buildEnclaveBrowserPath,
} from '../missionActionBindings.ts';

describe('examples/mission-console missionActionBindings', () => {
  it('builds hash-prefixed enclave routes and exports action binders', () => {
    assert.equal(buildEnclaveBrowserPath('/', 'nipr-dev'), '/#/enclave/nipr-dev');
    assert.equal(buildEnclaveBrowserPath('/defense/', 'airgap-scif'), '/defense/#/enclave/airgap-scif');
    assert.equal(typeof bindMissionEnclaveActions, 'function');
    assert.equal(typeof bindRoiCalculator, 'function');
  });
});
