import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { DEFAULT_GOVERNANCE_CONFIG } from '#config/defaults/governanceDefaults.ts';
import { createGovernanceServices } from '#cli/core/router.ts';
import { handleCheckChangeset } from '../changesetController.ts';

describe('changesetController', () => {
  const defaultServices = () => createGovernanceServices({
    loadGovernanceConfig: async () => ({
      config: DEFAULT_GOVERNANCE_CONFIG,
      sourcePath: null,
      sourceKind: 'default',
    }),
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

  it('auto-resolves local base ref when --body-file is passed with --base omitted on a branched repo', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cs-body-file-'));
    try {
      const git = (args: string[]) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' });
      git(['init', '-b', 'main']);
      git(['config', 'user.email', 'test@example.com']);
      git(['config', 'user.name', 'Test User']);
      fs.writeFileSync(path.join(dir, 'build-once-spa.config.ts'), 'export default { allowedCastFiles: [] };\n');
      git(['add', '.']);
      git(['commit', '-m', 'init']);

      git(['checkout', '-b', 'feat/add-cast']);
      fs.writeFileSync(path.join(dir, 'build-once-spa.config.ts'), 'export default { allowedCastFiles: ["hack.ts"] };\n');
      git(['add', '.']);
      git(['commit', '-m', 'add cast']);

      const body = [
        'Closes #715',
        '## Overview\nok',
        '## Description\nok',
        '## Testing Instructions\nok',
        '## Operational Readiness Checklist\n- Compatibility & Rollback: ok\n- Monitoring & Verification: ok\n- Safety & Privacy: ok',
      ].join('\n\n');
      fs.writeFileSync(path.join(dir, 'pr.md'), body);

      const res = await handleCheckChangeset({
        command: 'check-changeset',
        flags: { title: 'feat: test', 'body-file': 'pr.md', compact: true },
        cwd: dir,
        services: defaultServices(),
      });
      assert.equal(res.ok, false);
      assert.match(res.rawText ?? '', /UNJUSTIFIED_ESCAPE_HATCH/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
