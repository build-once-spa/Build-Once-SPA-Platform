import { spawn, type ChildProcess } from 'node:child_process';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { STDIO_MODE } from '@build-once-spa/contracts/cli';

/** Active headless Chrome process and its resolved DevTools HTTP endpoint. */
export interface ChromeLaunchSession {
  readonly proc: ChildProcess;
  readonly devToolsBase: string;
  readonly userDataDir: string;
}

/** Removes dbus noise from Chrome stderr and returns a compact diagnostic tail. */
export const sanitizeChromeStderr = (stderr: string, maxChars = 400): string => {
  const lines = stderr
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !/dbus|Failed to connect to the bus/i.test(line));
  const tail = lines.slice(-8).join(' | ').slice(-maxChars);
  return tail ? ` | stderr: ${tail}` : ' | stderr: (empty)';
};

/** Minimal process-like handle needed to observe Chrome's DevTools stderr stream. */
export interface DevToolsProcessLike {
  readonly stderr: NodeJS.ReadableStream | null;
  once(event: 'exit', listener: (code: number | null) => void): unknown;
  once(event: 'error', listener: (err: Error) => void): unknown;
  off(event: 'exit', listener: (code: number | null) => void): unknown;
  off(event: 'error', listener: (err: Error) => void): unknown;
}

/** Waits for Chrome's DevTools listening line; rejects on early exit or timeout. */
export const waitForDevToolsEndpoint = (
  proc: DevToolsProcessLike,
  chromeBin: string,
  timeoutMs: number,
): Promise<string> => {
  return new Promise((resolve, reject) => {
    let stderrBuf = '';
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const cleanup = (): void => {
      if (timer !== undefined) clearTimeout(timer);
      proc.stderr?.off('data', onData);
      proc.off('exit', onExit);
      proc.off('error', onError);
    };

    const fail = (message: string): void => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error(message));
    };

    const succeed = (devToolsBase: string): void => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(devToolsBase);
    };

    const onData = (chunk: Buffer): void => {
      stderrBuf += chunk.toString('utf8');
      const match = stderrBuf.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\/[^\s]+/);
      if (match?.[1]) succeed(`http://127.0.0.1:${match[1]}`);
    };

    const onExit = (code: number | null): void => {
      fail(
        `Headless Chrome exited prematurely (code=${code ?? 'null'}, bin=${chromeBin})${sanitizeChromeStderr(stderrBuf)}`,
      );
    };

    const onError = (err: Error): void => {
      fail(`Failed to spawn headless Chrome (bin=${chromeBin}): ${err.message}`);
    };

    timer = setTimeout(
      () =>
        fail(
          `Timed out starting headless Chrome (${timeoutMs}ms, bin=${chromeBin})${sanitizeChromeStderr(stderrBuf)}`,
        ),
      timeoutMs,
    );
    proc.stderr?.on('data', onData);
    proc.once('exit', onExit);
    proc.once('error', onError);
  });
};

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const cleanupFailedLaunch = async (proc: ChildProcess, userDataDir: string): Promise<void> => {
  proc.kill('SIGKILL');
  proc.stderr?.destroy();
  proc.unref();
  await fsp.rm(userDataDir, { recursive: true, force: true }).catch(() => undefined);
};

/** Launches headless Chrome over CDP with fresh profile dirs and bounded startup retries. */
export const launchChromeCdp = async (
  chromeBin: string,
  startupTimeoutMs: number,
  attempts = 3,
  retryDelayMs = 1000,
): Promise<ChromeLaunchSession> => {
  let lastError: Error | undefined;

  for (let attempt = 1; attempt <= Math.max(1, attempts); attempt += 1) {
    const userDataDir = await fsp.mkdtemp(path.join(os.tmpdir(), 'build-once-cdp-'));
    const proc = spawn(
      chromeBin,
      [
        '--headless=new',
        '--disable-gpu',
        '--no-sandbox',
        '--disable-dev-shm-usage',
        '--no-first-run',
        '--disable-background-networking',
        '--remote-debugging-port=0',
        `--user-data-dir=${userDataDir}`,
        'about:blank',
      ],
      { stdio: [STDIO_MODE.IGNORE, STDIO_MODE.IGNORE, STDIO_MODE.PIPE] },
    );

    try {
      const devToolsBase = await waitForDevToolsEndpoint(proc, chromeBin, startupTimeoutMs);
      return { proc, devToolsBase, userDataDir };
    } catch (err: unknown) {
      lastError = err instanceof Error ? err : new Error(String(err));
      await cleanupFailedLaunch(proc, userDataDir);
      if (attempt < attempts) await sleep(retryDelayMs);
    }
  }

  throw new Error(
    `Headless Chrome startup failed after ${attempts} attempt(s): ${lastError?.message ?? 'unknown error'}`,
  );
};
