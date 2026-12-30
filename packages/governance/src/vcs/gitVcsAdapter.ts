import { execFileSync } from 'node:child_process';
import { isProtectedVcsRef } from './protectedRef.ts';
import type { VcsPort } from './types.ts';

/** Command runner signature for executing git subcommands in a repository root. */
export type GitVcsRunner = (args: readonly string[], cwd: string) => string | null;

const defaultGitRunner: GitVcsRunner = (args, cwd) => {
  try {
    return execFileSync('git', [...args], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  } catch {
    return null;
  }
};

const splitNonEmptyLines = (raw: string | null): readonly string[] =>
  raw ? raw.split(/\r?\n/).map((line) => line.trim()).filter((line) => line.length > 0) : [];

/** Creates a `VcsPort` backed by `git` CLI invocations. */
export const createGitVcsAdapter = (runner: GitVcsRunner = defaultGitRunner): VcsPort => ({
  kind: 'git',
  resolveHeadSha: (rootDir) => {
    const out = runner(['rev-parse', 'HEAD'], rootDir);
    return out && out.length > 0 ? out : null;
  },
  resolveTreeSha: (rootDir, ref = 'HEAD') => {
    const out = runner(['rev-parse', `${ref}^{tree}`], rootDir);
    return out && out.length > 0 ? out : null;
  },
  resolveBranch: (rootDir) => {
    const out = runner(['rev-parse', '--abbrev-ref', 'HEAD'], rootDir);
    return out && out.length > 0 ? out : null;
  },
  isWorkingTreeClean: (rootDir) => {
    const out = runner(['status', '--porcelain'], rootDir);
    return out !== null && out.length === 0;
  },
  isProtectedRef: (rootDir, ref, protectedRefs) => {
    const branch = ref ?? (() => {
      const out = runner(['rev-parse', '--abbrev-ref', 'HEAD'], rootDir);
      return out && out.length > 0 ? out : null;
    })();
    return isProtectedVcsRef(branch, protectedRefs);
  },
  listChangedFiles: (rootDir, baseRef) => {
    const args = baseRef ? ['diff', '--name-only', `${baseRef}...HEAD`] : ['diff', '--name-only', 'HEAD'];
    return splitNonEmptyLines(runner(args, rootDir));
  },
});
