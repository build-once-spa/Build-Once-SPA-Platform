import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  renderWorkspaceCoreMd,
  renderWorkspaceRepoMapMd,
  renderWorkspaceToolchainMd,
} from '../workspaceRenderers.ts';

describe('workspaceRenderers', () => {
  it('renders core, repo-map, and toolchain markdown sections', () => {
    const config = {
      name: 'Demo',
      description: 'Demo workspace',
      maxL0Bytes: 8_192,
      maxModuleBytes: 12_288,
      repos: [{
        id: 'app',
        name: 'App',
        path: './app',
        role: 'SPA',
      }],
      rules: [],
      extraCoreBullets: [],
      relativeLinks: [],
      toolchain: {
        nodeVersion: '>=22.18',
        packageManager: 'npm' as const,
        verifyAllCommand: 'npm test',
        extraCommands: [],
        gates: [],
      },
    };

    assert.match(renderWorkspaceCoreMd(config, '/w/.ai', '/w'), /# Demo Workspace/);
    assert.match(renderWorkspaceRepoMapMd(config, '/w/.ai/modules', '/w'), /WS-REPO-MAP/);
    assert.match(renderWorkspaceToolchainMd(config), /WS-TOOLCHAIN-GATES/);
  });
});
