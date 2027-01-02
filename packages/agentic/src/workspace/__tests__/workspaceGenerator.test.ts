import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { checkWorkspaceDeterminism, generateWorkspaceContext } from '../workspaceGenerator.ts';

describe('workspace workspaceGenerator', () => {
  it('should generate deterministic core and module markdown within default budgets', () => {
    const config = {
      name: 'Demo',
      repos: [{
        id: 'core',
        name: 'Core',
        path: 'packages/core',
        role: 'Core package',
      }],
    };
    const res = generateWorkspaceContext(config);
    assert.equal(res.ok, true);
    assert.equal(checkWorkspaceDeterminism(config).ok, true);
  });
});
