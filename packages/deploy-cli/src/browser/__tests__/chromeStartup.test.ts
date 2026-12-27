import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { describe, it } from 'node:test';
import { sanitizeChromeStderr, waitForDevToolsEndpoint } from '../chromeStartup.ts';

describe('deploy-cli chromeStartup', () => {
  it('sanitizes dbus noise from stderr and resolves DevTools HTTP endpoint from child stderr', async () => {
    const cleaned = sanitizeChromeStderr('Failed to connect to the bus\nactual error');
    assert.ok(cleaned.includes('actual error'));
    assert.ok(!cleaned.includes('Failed to connect to the bus'));

    const proc = spawn(
      process.execPath,
      ['-e', 'process.stderr.write("DevTools listening on ws://127.0.0.1:9222/devtools/browser/abc\\n"); setTimeout(() => {}, 500);'],
      { stdio: ['ignore', 'ignore', 'pipe'] },
    );
    try {
      const endpoint = await waitForDevToolsEndpoint(proc, process.execPath, 3000);
      assert.equal(endpoint, 'http://127.0.0.1:9222');
    } finally {
      proc.kill('SIGKILL');
    }
  });
});
