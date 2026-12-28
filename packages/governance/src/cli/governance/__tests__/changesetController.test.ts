import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_GOVERNANCE_CONFIG } from '#config/defaults/governanceDefaults.ts';
import { createGovernanceServices } from '#cli/core/router.ts';
import { handleCheckChangeset } from '../changesetController.ts';

describe('changesetController', () => {
  const defaultServices = () => createGovernanceServices({
    loadGovernanceConfig: async () => ({ config: DEFAULT_GOVERNANCE_CONFIG, sourcePath: null, sourceKind: 'default' }),
  });

  it('evaluates inline changeset metadata and rejects missing GitHub/GitLab flags', async () => {
    const missingGh = await handleCheckChangeset({
      command: 'check-changeset',
      flags: { provider: 'github-pr' },
      cwd: '.',
      services: defaultServices(),
    });
    assert.equal(missingGh.statusCode, 400);

    const missingGl = await handleCheckChangeset({
      command: 'check-changeset',
      flags: { provider: 'gitlab-mr' },
      cwd: '.',
      services: defaultServices(),
    });
    assert.equal(missingGl.statusCode, 400);

    const body = [
      'Closes #1',
      '## Overview\nok',
      '## Description\nok',
      '## Testing Instructions\nok',
      '## Operational Readiness Checklist\n- Compatibility & Rollback: ok\n- Monitoring & Verification: ok\n- Safety & Privacy: ok',
    ].join('\n\n');

    const okRes = await handleCheckChangeset({
      command: 'check-changeset',
      flags: { title: 'feat: clean', body, compact: true },
      cwd: '.',
      services: defaultServices(),
    });
    assert.equal(okRes.ok, true);
    assert.match(okRes.rawText ?? '', /^PASS check-changeset/);
  });
});
