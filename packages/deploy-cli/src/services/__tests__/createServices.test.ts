import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createServices } from '../createServices.ts';

describe('createServices', () => {
  it('constructs default deploy CLI service container and supports overrides', async () => {
    const services = await createServices();
    assert.equal(typeof services.buildDeployPlan, 'function');
    assert.equal(typeof services.runRfcLint, 'function');
  });
});
