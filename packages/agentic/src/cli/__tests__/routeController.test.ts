import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { loadGovernanceConfig } from '@build-once-spa/governance/config';
import { handleAgenticRoute } from '../routeController.ts';

describe('agentic cli routeController', () => {
  it('validates flags and routes compliant targets cleanly', async () => {
    const services = { loadGovernanceConfig };
    const badRole = await handleAgenticRoute({
      command: 'route',
      flags: { data: 'public-oss' },
      cwd: process.cwd(),
      services,
    });
    assert.equal(badRole.statusCode, 400);

    const badFreedom = await handleAgenticRoute({
      command: 'route', flags: {
        role: 'executor',
        data: 'public-oss',
        'min-freedom': '2.5',
      }, cwd: process.cwd(), services,
    });
    assert.equal(badFreedom.statusCode, 400);

    const ok = await handleAgenticRoute({
      command: 'route', flags: {
        role: 'mechanical',
        data: 'public-oss',
        compact: true,
      }, cwd: process.cwd(), services,
    });
    assert.equal(ok.statusCode, 200);
    assert.match(ok.rawText ?? '', /^ROUTE /);
  });
});
