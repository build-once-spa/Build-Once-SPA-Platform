import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_TELEMETRY_LEDGER_REL_PATH,
  isAgenticKillSwitchEnvEnabled,
  resolveAgenticProcessEnv,
} from '../defaults.ts';

describe('agentic config defaults', () => {
  it('provides ledger path default, env map, and kill-switch flag evaluator', () => {
    assert.equal(DEFAULT_TELEMETRY_LEDGER_REL_PATH, '.ai/telemetry/sessions.jsonl');
    assert.equal(typeof resolveAgenticProcessEnv(), 'object');
    assert.equal(isAgenticKillSwitchEnvEnabled({ AGENTIC_KILL_SWITCH: '1' }), true);
    assert.equal(isAgenticKillSwitchEnvEnabled({ AGENTIC_KILL_SWITCH: '0' }), false);
  });
});
