import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { loadGovernanceConfig } from '@build-once-spa/governance/config';
import { handleRenderProfile, measureL0Bytes, resolveProfileReports } from '../contextProfileHelper.ts';

describe('agentic cli contextProfileHelper', () => {
  it('evaluates single/all profile reports and renders focused profile adapter via CLI', async () => {
    const sources = {
      core: '# Core\n',
      modules: [{ name: 'docs-and-ux-copy', description: 'Docs', body: 'Docs guide' }],
      environment: [],
    };
    const all = resolveProfileReports(sources, 100, 'all');
    assert.equal(all.ok, true);
    if (all.ok) assert.equal(all.profiles.length, 6);

    assert.equal(resolveProfileReports(sources, 100, 'invalid-profile').ok, false);
    assert.ok(measureL0Bytes(sources, { manifestVersion: 'v2.48', rfcs: ['RFC-001'] }) > 0);

    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-prof-'));
    try {
      fs.mkdirSync(path.join(dir, '.ai'), { recursive: true });
      fs.writeFileSync(path.join(dir, '.ai/core.md'), '# Core\n');
      const baseLoaded = await loadGovernanceConfig(dir);
      const res = await handleRenderProfile(
        {
          command: 'context',
          flags: { profile: 'docs-only', 'dry-run': true },
          cwd: dir,
          services: { loadGovernanceConfig: async () => baseLoaded },
        },
        dir,
        baseLoaded,
      );
      assert.equal(res.ok, true);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
