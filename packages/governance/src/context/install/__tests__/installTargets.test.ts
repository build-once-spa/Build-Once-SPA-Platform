import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  CONTEXT_HARNESS_INSTALL_TARGETS,
  resolveHarnessInstallTarget,
  resolveRegistryInstallPath,
} from '../installTargets.ts';

describe('installTargets', () => {
  it('resolves global, optionalDir, and workspace harness targets and registry path', () => {
    assert.ok(CONTEXT_HARNESS_INSTALL_TARGETS.length >= 6);
    const roots = { homeDir: '/home/dev', workspaceDir: '/repo' };

    const claude = resolveHarnessInstallTarget('claude', roots);
    assert.equal(claude.scope, 'global');
    assert.equal(claude.path, path.resolve('/home/dev', '.claude/CLAUDE.md'));
    assert.equal(claude.optionalDir, path.resolve('/home/dev', '.claude'));

    const cursor = resolveHarnessInstallTarget('cursor', roots);
    assert.equal(cursor.scope, 'workspace');
    assert.equal(cursor.path, path.resolve('/repo', '.cursor/rules/core.mdc'));

    assert.equal(resolveRegistryInstallPath(roots), path.resolve('/home/dev', '.config/ai-context/rules/registry.json'));
    assert.throws(() => resolveHarnessInstallTarget('unknown' as never, roots), /Unknown context harness/);
  });
});
