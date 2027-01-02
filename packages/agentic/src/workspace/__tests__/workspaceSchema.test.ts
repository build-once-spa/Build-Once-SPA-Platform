import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_WORKSPACE_L0_MAX_BYTES,
  DEFAULT_WORKSPACE_MODULE_MAX_BYTES,
  normalizeWorkspaceConfig,
  validateWorkspaceConfig,
} from '../workspaceSchema.ts';

describe('workspace workspaceSchema', () => {
  it('should normalize defaults and reject invalid workspace schemas', () => {
    assert.equal(DEFAULT_WORKSPACE_L0_MAX_BYTES, 8_192);
    assert.equal(DEFAULT_WORKSPACE_MODULE_MAX_BYTES, 12_288);

    const normalized = normalizeWorkspaceConfig({
      name: 'Demo',
      repos: [{
        id: 'core',
        name: 'Core',
        path: 'packages/core',
        role: 'Core lib',
      }],
    });
    assert.equal(normalized.maxL0Bytes, 8_192);

    const invalid = validateWorkspaceConfig({ name: '', repos: [] });
    assert.equal(invalid.ok, false);
    assert.equal(invalid.findings.some((f) => f.code === 'invalid-schema'), true);
  });
});
