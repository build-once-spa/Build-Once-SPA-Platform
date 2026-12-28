import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  AGENTIC_CLI_USAGE,
  AGENTIC_CLI_VERSION,
  createAgenticServices,
  dispatchAgenticCli,
  parseAgenticFlags,
} from '../router.ts';

describe('agentic cli router', () => {
  it('parses CLI flags and dispatches help, version, and unknown command errors', async () => {
    assert.deepEqual(parseAgenticFlags(['--root', '/tmp', '--dry-run']), { root: '/tmp', 'dry-run': true });
    assert.equal(typeof createAgenticServices().loadGovernanceConfig, 'function');

    const help = await dispatchAgenticCli(['help']);
    assert.equal(help.statusCode, 200);
    assert.equal(help.rawText, AGENTIC_CLI_USAGE);

    const ver = await dispatchAgenticCli(['--version']);
    assert.equal(ver.rawText, AGENTIC_CLI_VERSION);

    const unknown = await dispatchAgenticCli(['nope']);
    assert.equal(unknown.statusCode, 404);

    const adapters = await dispatchAgenticCli(['config', 'adapters', '--json']);
    assert.equal(adapters.statusCode, 200);

    const skills = await dispatchAgenticCli(['skills', 'list', '--json']);
    assert.equal(skills.statusCode, 200);

    const mined = await dispatchAgenticCli(['skills', 'mine', '--json']);
    assert.equal(mined.statusCode, 200);
  });
});
