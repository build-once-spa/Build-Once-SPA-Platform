import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { loadGovernanceConfig } from '@build-once-spa/governance/config';
import { handleAgenticContext } from '../contextController.ts';

describe('agentic cli contextController', () => {
  it('returns usage error on invalid subcommand and resolves context rule via injected manifest loader', async () => {
    const usage = await handleAgenticContext({
      command: 'context',
      args: ['bogus'],
      flags: {},
      cwd: process.cwd(),
      services: { loadGovernanceConfig },
    });
    assert.equal(usage.ok, false);
    assert.equal(usage.statusCode, 400);

    const ruleRes = await handleAgenticContext({
      command: 'context',
      args: ['rule', 'resolve', 'MISSING-99'],
      flags: {},
      cwd: process.cwd(),
      services: {
        loadGovernanceConfig: async () => ({
          ...(await loadGovernanceConfig(process.cwd())),
          sourcePath: null,
          sourceKind: 'default',
        }),
      },
    });
    assert.equal(ruleRes.ok, false);

    const mineMissing = await handleAgenticContext({
      command: 'context',
      args: ['mine-signals'],
      flags: {},
      cwd: process.cwd(),
      services: { loadGovernanceConfig },
    });
    assert.equal(mineMissing.statusCode, 400);
    assert.equal(mineMissing.exitCode, 2);
  });
});
