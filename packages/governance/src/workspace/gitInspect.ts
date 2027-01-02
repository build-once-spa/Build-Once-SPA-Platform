import { execFileSync } from 'node:child_process';
import { STDIO_MODE } from '@build-once-spa/contracts/cli';
import fs from 'node:fs';
import path from 'node:path';
import type { WorkspaceBranchInfo, WorkspaceRepoState } from './types.ts';

interface GitCommandResult {
  readonly ok: boolean;
  readonly stdout: string;
  readonly stderr: string;
}

const ACTIVE_OP_MARKERS: readonly (readonly [string, string])[] = [
  ['rebase-merge', 'rebase'],
  ['rebase-apply', 'rebase'],
  ['MERGE_HEAD', 'merge'],
  ['CHERRY_PICK_HEAD', 'cherry-pick'],
  ['REVERT_HEAD', 'revert'],
  ['BISECT_LOG', 'bisect'],
];

const readErrorProp = (err: unknown, key: 'stdout' | 'stderr' | 'message'): string | null => {
  if (err === null || typeof err !== 'object') return null;
  const val = Object.getOwnPropertyDescriptor(err, key)?.value;
  return typeof val === 'string' ? val.trimEnd() : null;
};

/** Executes `git` with argument array (no shell interpolation) and captures stdout/stderr. */
export const runGit = (cwd: string, args: readonly string[]): GitCommandResult => {
  try {
    const stdout = execFileSync('git', [...args], {
      cwd,
      encoding: 'utf8',
      stdio: [STDIO_MODE.IGNORE, STDIO_MODE.PIPE, STDIO_MODE.PIPE],
    });
    return { ok: true, stdout: stdout.trimEnd(), stderr: '' };
  } catch (err: unknown) {
    return {
      ok: false,
      stdout: readErrorProp(err, 'stdout') ?? '',
      stderr: readErrorProp(err, 'stderr') ?? readErrorProp(err, 'message') ?? 'git command failed',
    };
  }
};

/** Detects an in-progress rebase, merge, cherry-pick, revert, or bisect in `.git`. */
const detectActiveGitOperation = (gitDir: string): string | null => {
  for (const [marker, label] of ACTIVE_OP_MARKERS) {
    if (fs.existsSync(path.join(gitDir, marker))) return label;
  }
  return null;
};

/** Parses `git worktree list --porcelain` into a map of `branchName -> worktreePath`. */
const parseWorktreeList = (porcelain: string): Map<string, string> => {
  const map = new Map<string, string>();
  let currentPath: string | null = null;

  for (const rawLine of porcelain.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line.length === 0) {
      currentPath = null;
      continue;
    }
    if (line.startsWith('worktree ')) {
      currentPath = path.resolve(line.slice('worktree '.length));
    } else if (line.startsWith('branch refs/heads/') && currentPath) {
      map.set(line.slice('branch refs/heads/'.length), currentPath);
    }
  }
  return map;
};

/** Inspects git repository worktree, dirty state, active operations, and branch tracking. */
export const inspectWorkspaceRepo = (rootDir: string, mainBranch = 'main'): WorkspaceRepoState => {
  const resolvedRoot = path.resolve(rootDir);
  const inside = runGit(resolvedRoot, ['rev-parse', '--is-inside-work-tree']);
  if (!inside.ok || inside.stdout.trim() !== 'true') {
    return {
      rootDir: resolvedRoot,
      isGitRepo: false,
      headBranch: null,
      detached: false,
      dirty: false,
      activeOperation: null,
      mainWorktreePath: null,
      branchWorktrees: new Map(),
      branches: [],
    };
  }

  const gitDirRes = runGit(resolvedRoot, ['rev-parse', '--git-dir']);
  const gitDir = gitDirRes.ok ? path.resolve(resolvedRoot, gitDirRes.stdout.trim()) : path.join(resolvedRoot, '.git');
  const activeOperation = detectActiveGitOperation(gitDir);

  const statusRes = runGit(resolvedRoot, ['status', '--porcelain']);
  const dirty = statusRes.ok && statusRes.stdout.trim().length > 0;

  const headRes = runGit(resolvedRoot, ['symbolic-ref', '--quiet', '--short', 'HEAD']);
  const detached = !headRes.ok || headRes.stdout.trim().length === 0;
  const headBranch = detached ? null : headRes.stdout.trim();

  const wtRes = runGit(resolvedRoot, ['worktree', 'list', '--porcelain']);
  const branchWorktrees = wtRes.ok ? parseWorktreeList(wtRes.stdout) : new Map<string, string>();
  const mainWorktreePath = branchWorktrees.get(mainBranch) ?? null;

  const mergedRes = runGit(resolvedRoot, [
    'branch',
    '--merged',
    mainBranch,
    '--format=%(refname:short)',
  ]);
  const mergedSet = new Set(
    mergedRes.ok ? mergedRes.stdout.split(/\r?\n/).map((s) => s.trim()).filter(Boolean) : [],
  );

  const refsRes = runGit(resolvedRoot, ['for-each-ref', '--format=%(refname:short)%09%(upstream:track)', 'refs/heads']);
  const branches: WorkspaceBranchInfo[] = [];
  if (refsRes.ok && refsRes.stdout.length > 0) {
    for (const line of refsRes.stdout.split(/\r?\n/)) {
      const [name, track = ''] = line.split('\t');
      if (!name) continue;
      const wt = branchWorktrees.get(name);
      branches.push({
        name,
        track: track.trim(),
        mergedIntoMain: mergedSet.has(name),
        ...(wt === undefined ? {} : { worktreePath: wt }),
      });
    }
  }

  return {
    rootDir: resolvedRoot,
    isGitRepo: true,
    headBranch,
    detached,
    dirty,
    activeOperation,
    mainWorktreePath,
    branchWorktrees,
    branches,
  };
};
