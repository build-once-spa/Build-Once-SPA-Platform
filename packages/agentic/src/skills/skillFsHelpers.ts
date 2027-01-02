import { execFileSync } from 'node:child_process';
import {
  existsSync,
  lstatSync,
  readdirSync,
  readFileSync,
  readlinkSync,
} from 'node:fs';
import path from 'node:path';
import { STDIO_MODE } from '@build-once-spa/contracts/cli';
import type { SkillCommandRunner } from './types.ts';

/** Default synchronous command runner for skill store bootstrapping. */
export const defaultSkillCommandRunner: SkillCommandRunner = (cmd, args, cwd) => {
  try {
    return {
      status: 0,
      stdout: execFileSync(cmd, [...args], {
        cwd,
        encoding: 'utf8',
        stdio: [STDIO_MODE.IGNORE, STDIO_MODE.PIPE, STDIO_MODE.PIPE],
      }),
      stderr: '',
    };
  } catch (err: unknown) {
    return {
      status: 1,
      stdout: '',
      stderr: err instanceof Error ? err.message : String(err),
    };
  }
};

const isIgnoredSkillEntry = (name: string): boolean =>
  name === '__pycache__' || name === '.DS_Store' || name.endsWith('.pyc');

/** Returns true if a file path inside a skill directory should be excluded from copying. */
export const isIgnoredSkillPath = (filePath: string): boolean =>
  filePath.split(path.sep).some((segment) => segment === '__pycache__' || segment === '.DS_Store')
  || path.basename(filePath).endsWith('.pyc');

const collectRelFiles = (dir: string, rel = ''): string[] =>
  existsSync(dir)
    ? readdirSync(dir, { withFileTypes: true })
      .sort((a, b) => a.name.localeCompare(b.name))
      .flatMap((e) =>
        isIgnoredSkillEntry(e.name)
          ? []
          : e.isDirectory()
            ? collectRelFiles(path.join(dir, e.name), rel ? path.join(rel, e.name) : e.name)
            : e.isFile()
              ? [rel ? path.join(rel, e.name) : e.name]
              : [],
      )
    : [];

/** Compares two skill directories byte-for-byte excluding ignored cache files. */
export const skillDirsEqual = (src: string, dest: string): boolean => {
  if (!existsSync(dest) || lstatSync(dest).isSymbolicLink()) return false;

  const a = collectRelFiles(src);
  const b = collectRelFiles(dest);
  return a.length === b.length && a.every((r, i) => r === b[i] && readFileSync(path.join(src, r)).equals(readFileSync(path.join(dest, r))));
};

/** Returns true if `dest` is a symlink resolving to `src`. */
export const skillSymlinkMatches = (dest: string, src: string): boolean => {
  try {
    return lstatSync(dest).isSymbolicLink() && path.resolve(path.dirname(dest), readlinkSync(dest)) === path.resolve(src);
  } catch {
    return false; // Missing or unreadable symlinks count as drifted.
  }
};
