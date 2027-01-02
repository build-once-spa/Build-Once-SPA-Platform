import { execFileSync } from 'node:child_process';
import { STDIO_MODE } from '@build-once-spa/contracts/cli';
import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_LINT_CONFIG } from '../config/defaults/lintDefaults.ts';

const walkRepoFiles = (
  rootDir: string,
  skipDirs: ReadonlySet<string>,
  dir = rootDir,
  out: string[] = [],
): string[] => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (skipDirs.has(entry.name)) continue;

    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkRepoFiles(rootDir, skipDirs, full, out);
    else out.push(path.relative(rootDir, full).replace(/\\/g, '/'));
  }

  return out;
};

/** Collects target relative file paths from explicit files, full repo walk, or `git diff`. */
export const collectComplianceFiles = (options: {
  rootDir: string;
  baseRef?: string;
  allFiles?: boolean;
  files?: readonly string[];
  skipDirs?: readonly string[];
}): string[] => {
  const skipDirs = new Set(options.skipDirs ?? DEFAULT_LINT_CONFIG.skipDirs);

  if (options.files) {
    return options.files
      .map((f) => f.replace(/\\/g, '/'))
      .filter((f) => fs.existsSync(path.join(options.rootDir, f)));
  }

  if (options.allFiles) return walkRepoFiles(options.rootDir, skipDirs);

  const baseRef = options.baseRef ?? 'HEAD~1';
  try {
    const raw = execFileSync('git', ['diff', '--name-only', `${baseRef}...HEAD`], {
      cwd: options.rootDir,
      encoding: 'utf8',
      stdio: [STDIO_MODE.IGNORE, STDIO_MODE.PIPE, STDIO_MODE.IGNORE],
    });
    const changed = raw
      .split('\n')
      .map((line) => line.trim().replace(/\\/g, '/'))
      .filter((f) => f.length > 0 && !f.split('/').some((seg) => skipDirs.has(seg)) && fs.existsSync(path.join(options.rootDir, f)));
    return [...new Set(changed)];
  } catch (err) {
    void err;
    // Non-git or shallow single-commit checkout: fall back to full repo scan cleanly.
    return walkRepoFiles(options.rootDir, skipDirs);
  }
};
