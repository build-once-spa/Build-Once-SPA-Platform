import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import {
  launchChromeCdp,
  sanitizeChromeStderr,
  waitForDevToolsEndpoint,
} from '../browser/chromeStartup.ts';

function makeFakeChrome(script: string): { dir: string; bin: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deploy-cli-fake-chrome-'));
  const bin = path.join(dir, 'fake-chrome.mjs');
  fs.writeFileSync(bin, `#!/usr/bin/env node\n${script}`, { mode: 0o755 });
  return { dir, bin };
}

describe('deploy-cli headless Chrome startup hardening', () => {
  it('filters dbus noise and keeps actionable stderr diagnostics', () => {
    const detail = sanitizeChromeStderr(
      'dbus[12]: Failed to connect to the bus\nFATAL: sandbox initialization failed\n',
    );
    assert.match(detail, /FATAL: sandbox initialization failed/);
    assert.doesNotMatch(detail, /Failed to connect to the bus/);
  });

  it('resolves DevTools endpoint on startup and rejects with filtered stderr on timeout', async () => {
    const good = spawn(
      process.execPath,
      ['-e', "console.error('DevTools listening on ws://127.0.0.1:4567/devtools/browser/abc'); setInterval(() => {}, 1000)"],
      { stdio: ['ignore', 'ignore', 'pipe'] },
    );
    try {
      assert.equal(await waitForDevToolsEndpoint(good, 'fake-chrome', 2000), 'http://127.0.0.1:4567');
    } finally {
      good.kill('SIGKILL');
    }

    const noisy = spawn(
      process.execPath,
      ['-e', "console.error('dbus: Failed to connect to the bus'); console.error('real crash'); setInterval(() => {}, 1000)"],
      { stdio: ['ignore', 'ignore', 'pipe'] },
    );
    try {
      await assert.rejects(
        () => waitForDevToolsEndpoint(noisy, 'fake-chrome', 150),
        (error: unknown) => {
          assert.ok(error instanceof Error);
          assert.match(error.message, /Timed out starting headless Chrome \(150ms/);
          assert.match(error.message, /real crash/);
          assert.doesNotMatch(error.message, /Failed to connect to the bus/);
          return true;
        },
      );
    } finally {
      noisy.kill('SIGKILL');
    }
  });

  it('retries startup with a fresh profile and succeeds on a later attempt', async () => {
    const stateFile = path.join(os.tmpdir(), `deploy-cli-chrome-attempts-${process.pid}-${Date.now()}.txt`);
    const { dir, bin } = makeFakeChrome(`
      import fs from 'node:fs';
      const stateFile = ${JSON.stringify(stateFile)};
      let count = 0;
      try { count = Number(fs.readFileSync(stateFile, 'utf8')) || 0; } catch {}
      fs.writeFileSync(stateFile, String(count + 1));
      if (count === 0) {
        console.error('dbus: Failed to connect to the bus');
        process.exit(1);
      }
      console.error('DevTools listening on ws://127.0.0.1:4321/devtools/browser/fake');
      setInterval(() => {}, 1000);
    `);
    try {
      const session = await launchChromeCdp(bin, 2000, 2, 5);
      assert.equal(session.devToolsBase, 'http://127.0.0.1:4321');
      assert.equal(fs.readFileSync(stateFile, 'utf8'), '2');
      session.proc.kill('SIGKILL');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
      fs.rmSync(stateFile, { force: true });
    }
  });
});
