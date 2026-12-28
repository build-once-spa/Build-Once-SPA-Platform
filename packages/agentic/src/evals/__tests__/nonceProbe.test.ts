import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildNonceProbePrompt,
  evaluateNonceEcho,
  runNonceSmokeProbe,
} from '../nonceProbe.ts';

describe('nonceProbe', () => {
  it('echoes nonces across trials and fails honestly without fabrication when unavailable', async () => {
    const prompt = buildNonceProbePrompt('NONCE-XYZ');
    assert.match(prompt, /NONCE-XYZ/);
    assert.equal(evaluateNonceEcho('Result: NONCE-XYZ', 'NONCE-XYZ'), true);
    assert.equal(evaluateNonceEcho('Result: other', 'NONCE-XYZ'), false);

    const passed = await runNonceSmokeProbe({
      harness: 'opencode',
      cwd: '/tmp',
      nonce: 'NONCE-XYZ',
      trials: 2,
      dateIso: '2026-12-28',
      runner: async () => ({
        available: true,
        stdout: 'NONCE-XYZ',
        stderr: '',
        exitCode: 0,
        modelId: 'test-model',
        harnessVersion: '1.0.0',
      }),
    });
    assert.equal(passed.status, 'passed');
    assert.equal(passed.passRate, 1);

    const unavailable = await runNonceSmokeProbe({
      harness: 'codex',
      cwd: '/tmp',
      nonce: 'NONCE-XYZ',
      trials: 2,
      dateIso: '2026-12-28',
      runner: async () => ({
        available: false,
        stdout: '',
        stderr: 'codex binary not found under /Users/example/bin',
        exitCode: null,
      }),
    });
    assert.equal(unavailable.status, 'unavailable');
    assert.equal(unavailable.passRate, null);
    assert.doesNotMatch(unavailable.limitationNote ?? '', /\/Users\/example/);
  });
});
