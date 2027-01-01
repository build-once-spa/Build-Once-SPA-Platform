import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  AGENTIC_DEFAULTS,
  DEFAULT_TELEMETRY_LEDGER_REL_PATH,
  isAgenticKillSwitchEnvEnabled,
  resolveAgenticProcessEnv,
} from '../defaults.ts';

describe('agentic config defaults', () => {
  it('provides frozen agentic defaults, ledger path, env map, and kill-switch flag evaluator', () => {
    assert.equal(Object.isFrozen(AGENTIC_DEFAULTS), true);
    assert.equal(AGENTIC_DEFAULTS.unknownValue, 'unknown');
    assert.equal(DEFAULT_TELEMETRY_LEDGER_REL_PATH, '.ai/telemetry/sessions.jsonl');
    assert.equal(typeof resolveAgenticProcessEnv(), 'object');
    assert.equal(isAgenticKillSwitchEnvEnabled({ AGENTIC_KILL_SWITCH: '1' }), true);
    assert.equal(isAgenticKillSwitchEnvEnabled({ AGENTIC_KILL_SWITCH: '0' }), false);
  });
});
