import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  resolveAgenticBaseContextDir,
  resolveAgenticBaseRulesRegistryPath,
} from '../baseContext.ts';

describe('agentic context baseContext', () => {
  it('resolves bundled base-context directory and rules registry path on disk', () => {
    const dir = resolveAgenticBaseContextDir();
    const reg = resolveAgenticBaseRulesRegistryPath();
    assert.equal(existsSync(dir), true);
    assert.equal(existsSync(reg), true);
    assert.ok(reg.endsWith('rules/registry.json'));
  });
});
