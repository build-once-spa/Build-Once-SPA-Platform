import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { loadGovernanceConfig } from '@build-once-spa/governance/config';
import { handleAgenticWatchChecks } from '../watchChecksController.ts';

describe('agentic cli watchChecksController', () => {
  it('validates repo/pr flags and reports pass/fail status from injected ghRunner', async () => {
    const badRepo = await handleAgenticWatchChecks({
      command: 'watch-checks', flags: { repo: 'bad', pr: '1' }, cwd: process.cwd(), services: { loadGovernanceConfig },
    });
    assert.equal(badRepo.statusCode, 400);

    const pass = await handleAgenticWatchChecks({
      command: 'watch-checks',
      flags: { repo: 'org/repo', pr: '12', compact: true },
      cwd: process.cwd(),
      services: {
        loadGovernanceConfig,
        ghRunner: async () => ({
          exitCode: 0,
          stdout: JSON.stringify([{ name: 'ci', bucket: 'pass' }]),
          stderr: '',
        }),
      },
    });
    assert.equal(pass.statusCode, 200);
    assert.match(pass.rawText ?? '', /^CHECKS PASS org\/repo#12/);
  });
});
