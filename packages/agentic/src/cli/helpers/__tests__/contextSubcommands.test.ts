import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { loadGovernanceConfig } from '@build-once-spa/governance/config';
import { handleBundleSubcommand, handleCheckDuplicatesSubcommand } from '../contextSubcommands.ts';

describe('agentic cli helpers contextSubcommands', () => {
  it('returns 400 config errors when bundle or duplicates settings are null', async () => {
    const loaded = await loadGovernanceConfig(process.cwd());
    const text = (v: string) => v;
    const baseCfg = { ...loaded.config.aiContext, bundle: null, duplicates: null };

    const bundleRes = handleBundleSubcommand(process.cwd(), baseCfg, true, text);
    assert.equal(bundleRes.statusCode, 400);

    const dupRes = handleCheckDuplicatesSubcommand(
      {
        command: 'context',
        flags: {},
        cwd: process.cwd(),
        services: { loadGovernanceConfig },
      },
      process.cwd(),
      baseCfg,
      text,
    );
    assert.equal(dupRes.statusCode, 400);
  });
});
