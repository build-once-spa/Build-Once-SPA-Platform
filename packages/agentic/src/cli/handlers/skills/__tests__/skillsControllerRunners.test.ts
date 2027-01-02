import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { runSkillsBootstrapSubcommand, runSkillsSyncOrExpose } from '../skillsControllerRunners.ts';

describe('skillsControllerRunners', () => {
  it('supports dry-run bootstrap and check subcommands', () => {
    const boot = runSkillsBootstrapSubcommand({
      json: true,
      dryRun: true,
      harnesses: 'all',
      scope: 'project',
      mode: 'copy',
      regOpts: { rootDir: '/tmp' },
    });
    assert.equal(boot.ok, true);

    const check = runSkillsSyncOrExpose({
      sub: 'check',
      json: true,
      compact: true,
      check: true,
      installDefaults: false,
      common: {
        rootDir: '/tmp',
        projectDir: '/tmp',
        dryRun: true,
        check: true,
        targetDir: '/tmp/nonexistent-skills',
      },
    });
    assert.equal(check.ok, true);
  });
});
