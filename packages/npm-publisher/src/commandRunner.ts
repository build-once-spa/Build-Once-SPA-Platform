import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { CommandRunner } from './types.ts';

const execFileAsync = promisify(execFile);

const readExecError = (error: unknown): { code: number; stdout: string; stderr: string } => {
  if (typeof error !== 'object' || error === null) {
    return { code: 1, stdout: '', stderr: String(error || 'Command failed') };
  }

  const code = 'code' in error && typeof error.code === 'number' ? error.code : 1;
  const stdout = 'stdout' in error && error.stdout !== undefined ? String(error.stdout) : '';
  const stderr =
    'stderr' in error && error.stderr !== undefined
      ? String(error.stderr)
      : error instanceof Error
        ? error.message
        : 'Command failed';

  return { code, stdout, stderr };
};

/** Default subprocess runner executing npm commands via `execFile` without shell interpolation. */
export const defaultCommandRunner: CommandRunner = async (command, args, options) => {
  try {
    const { stdout, stderr } = await execFileAsync(command, [...args], {
      cwd: options.cwd,
      env: options.env,
    });
    return {
      ok: true,
      code: 0,
      stdout: String(stdout),
      stderr: String(stderr),
    };
  } catch (error: unknown) {
    const { code, stdout, stderr } = readExecError(error);
    return {
      ok: false,
      code,
      stdout,
      stderr,
    };
  }
};
