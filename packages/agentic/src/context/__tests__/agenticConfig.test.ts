import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { defineAgenticConfig } from '../agenticConfig.ts';

describe('agenticConfig', () => {
  it('returns typed agentic/governance config unchanged', () => {
    const cfg = defineAgenticConfig({ presets: ['rfc-001'] });
    assert.deepEqual(cfg.presets, ['rfc-001']);
  });
});
