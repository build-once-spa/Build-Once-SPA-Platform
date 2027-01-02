import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { STDIO_MODE } from '@build-once-spa/contracts/cli';
import type { HandoffLedgerProbe, WorktreeEntry } from './types/ledger.ts';

const runGit = (cwd: string, args: readonly string[]): string | null => {
  try {
    return execFileSync('git', [...args], {
      cwd,
      encoding: 'utf8',
      stdio: [STDIO_MODE.IGNORE, STDIO_MODE.PIPE, STDIO_MODE.IGNORE],
    }).trim();
  } catch {
    return null;
  }
};

const isGitRepoDir = (dir: string): boolean => fs.existsSync(path.join(dir, '.git'));

const discoverWorkspaceRepos = (rootDir: string, explicitRepos?: readonly string[]): readonly string[] => {
  if (explicitRepos && explicitRepos.length > 0) {
    return [...new Set(explicitRepos.map((repo) => path.resolve(rootDir, repo)).filter(isGitRepoDir))];
  }

  const resolvedRoot = path.resolve(rootDir);
  const repos: string[] = [];
  if (isGitRepoDir(resolvedRoot)) repos.push(resolvedRoot);

  if (fs.existsSync(resolvedRoot) && fs.statSync(resolvedRoot).isDirectory()) {
    for (const entry of fs.readdirSync(resolvedRoot, { withFileTypes: true })) {
      if (!entry.isDirectory() || entry.name.startsWith('.') || entry.name === 'node_modules') continue;
      const candidate = path.join(resolvedRoot, entry.name);
      if (isGitRepoDir(candidate) && !repos.includes(candidate)) {
        repos.push(candidate);
      }
    }
  }

  return repos;
};

const parseWorktreeListPorcelain = (output: string, repoDir: string): readonly WorktreeEntry[] => {
  const blocks = output.split(/\r?\n\r?\n/).map((block) => block.trim()).filter(Boolean);
  const repoName = path.basename(repoDir);
  const entries: WorktreeEntry[] = [];

  for (let i = 0; i < blocks.length; i += 1) {
    const block = blocks[i];
    if (!block) continue;

    let worktreePath = '';
    let headSha: string | null = null;
    let branch: string | null = null;
    let isBare = false;

    for (const line of block.split(/\r?\n/)) {
      if (line.startsWith('worktree ')) worktreePath = line.slice('worktree '.length).trim();
      else if (line.startsWith('HEAD ')) headSha = line.slice('HEAD '.length).trim();
      else if (line.startsWith('branch ')) branch = line.slice('branch '.length).trim().replace(/^refs\/heads\//, '');
      else if (line === 'bare') isBare = true;
    }

    if (worktreePath.length === 0) continue;
    entries.push({
      repoDir,
      repoName,
      path: worktreePath,
      headSha,
      branch,
      isBare,
      isMain: i === 0,
    });
  }

  return entries;
};

const safeStatMtimeMs = (absPath: string): number | null => {
  if (!fs.existsSync(absPath)) return null;
  return fs.statSync(absPath).mtimeMs;
};

const readLatestDirtyFileMtimeMs = (worktreePath: string): number | null => {
  const status = runGit(worktreePath, ['status', '--porcelain', '-z']);
  if (!status) return null;

  let maxMs: number | null = null;
  for (const record of status.split('\0')) {
    if (record.length < 4) continue;
    const relPath = record.slice(3).trim();
    if (!relPath) continue;

    const mtimeMs = safeStatMtimeMs(path.resolve(worktreePath, relPath));
    if (mtimeMs !== null && (maxMs === null || mtimeMs > maxMs)) {
      maxMs = mtimeMs;
    }
  }

  return maxMs;
};

const readLatestWorktreeMutationMs = (worktreePath: string): number | null => {
  const commitIso = runGit(worktreePath, ['log', '-1', '--format=%cI']);
  const commitMs = commitIso ? Date.parse(commitIso) : Number.NaN;
  const dirtyMs = readLatestDirtyFileMtimeMs(worktreePath);

  const candidates = [
    ...(Number.isFinite(commitMs) ? [commitMs] : []),
    ...(dirtyMs !== null ? [dirtyMs] : []),
  ];
  return candidates.length > 0 ? Math.max(...candidates) : null;
};

/** Creates the default git/filesystem `HandoffLedgerProbe`. */
export const createDefaultHandoffLedgerProbe = (): HandoffLedgerProbe => ({
  discoverRepos: discoverWorkspaceRepos,
  listWorktrees: (repoDir: string) => {
    const raw = runGit(repoDir, ['worktree', 'list', '--porcelain']);
    return raw ? parseWorktreeListPorcelain(raw, repoDir) : [];
  },
  latestMutationMs: readLatestWorktreeMutationMs,
});
