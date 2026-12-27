import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, it } from 'node:test';
import { buildContextInstallPlan, expandInstallTargetPath } from '../contextInstallPlan.ts';

describe('agentic cli helpers contextInstallPlan', () => {
  it('expands ~/ paths and rejects protected CLI settings targets', () => {
    const roots = { homeDir: '/home/u', workspaceDir: '/ws' };
    assert.equal(expandInstallTargetPath('~/notes.md', roots, '/ws'), path.resolve('/home/u/notes.md'));

    const refused = buildContextInstallPlan(
      '/ws/repo',
      {
        homeDir: '',
        workspaceDir: '',
        requiredSources: [],
        files: [{ from: 'a.md', to: '~/.gemini/config/config.json' }],
        directories: [],
        pointers: [],
        cleanupPaths: [],
      },
      roots,
    );
    assert.match(refused.error ?? '', /Refusing protected CLI settings target/);

    const ok = buildContextInstallPlan(
      '/ws/repo',
      {
        homeDir: '',
        workspaceDir: '',
        requiredSources: [],
        files: [{ from: 'a.md', to: 'out/a.md' }],
        directories: [{ from: 'mods', to: 'out/mods' }],
        pointers: [{ path: 'out/ptr.md', content: 'hi' }],
        cleanupPaths: [],
      },
      roots,
    );
    assert.equal(ok.plan?.files.length, 1);
    assert.equal(ok.plan?.directories?.length, 1);
    assert.equal(ok.plan?.pointers?.length, 1);
  });
});
