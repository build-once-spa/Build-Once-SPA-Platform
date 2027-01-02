import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { VCS_DEFAULTS } from '../vcs/vcsDefaults.ts';
import type {
  ChangesetFileDiff,
  ChangesetInput,
  ChangesetProviderAdapter,
  ChangesetRef,
} from './types.ts';

/** Injectable git runner signature for `createLocalGitChangesetAdapter`. */
export type GitRunner = (args: readonly string[], cwd: string) => string;

/** Configuration options for `createLocalGitChangesetAdapter`. */
export interface LocalGitChangesetAdapterOptions {
  readonly cwd: string;
  readonly title: string;
  readonly body: string;
  readonly author?: string;
  readonly labels?: readonly string[];
  readonly runGit?: GitRunner;
}

const defaultGitRunner: GitRunner = (args, cwd) => execFileSync('git', [...args], { cwd, encoding: 'utf8' });

/** Resolves the default git base ref (`origin/main` or `main`) for local changeset checks when `--base` is omitted. */
export const resolveDefaultLocalBaseRef = (
  cwd: string,
  runGit: GitRunner = defaultGitRunner,
): { readonly isGitRepo: boolean; readonly baseRef: string | null; readonly currentBranch: string | null } => {
  try {
    if (runGit(['rev-parse', '--is-inside-work-tree'], cwd).trim() !== 'true') {
      return { isGitRepo: false, baseRef: null, currentBranch: null };
    }
  } catch {
    return { isGitRepo: false, baseRef: null, currentBranch: null };
  }
  let currentBranch: string | null = null;
  try {
    currentBranch = runGit(['rev-parse', '--abbrev-ref', VCS_DEFAULTS.headRef], cwd).trim();
  } catch {
    currentBranch = null;
  }

  for (const candidate of [VCS_DEFAULTS.baseRef, 'main'] as const) {
    try {
      runGit(['rev-parse', '--verify', '--quiet', candidate], cwd);
      return { isGitRepo: true, baseRef: candidate, currentBranch };
    } catch { continue; }
  }
  return { isGitRepo: true, baseRef: null, currentBranch };
};

const parseDiffPatchesByFile = (rawDiff: string): Map<string, string> => {
  const patches = new Map<string, string>();
  for (const section of rawDiff.split(/^diff --git /m).slice(1)) {
    const match = /\sb\/(.+)$/.exec(section.split('\n', 1)[0] ?? '');
    if (match?.[1]) patches.set(match[1].trim(), section);
  }
  return patches;
};

const buildUntrackedFileDiff = (cwd: string, filePath: string): ChangesetFileDiff => {
  try {
    const absPath = path.resolve(cwd, filePath);
    if (!fs.statSync(absPath).isFile()) return { path: filePath, additions: 0, deletions: 0 };

    const buf = fs.readFileSync(absPath);
    if (buf.subarray(0, 8192).includes(0)) return { path: filePath, additions: 0, deletions: 0 };
    const text = buf.toString('utf8');
    const lines = text.length === 0 ? [] : text.replace(/\n$/, '').split('\n');
    return {
      path: filePath,
      additions: lines.length,
      deletions: 0,
      patch: `@@ -0,0 +1,${lines.length} @@\n${lines.map((l) => `+${l}`).join('\n')}`,
    };
  } catch { return { path: filePath, additions: 0, deletions: 0 }; }
};

const resolveDiffTarget = (runGit: GitRunner, cwd: string, baseRef: string, headRef: string): string => {
  if (headRef === VCS_DEFAULTS.headRef) {
    try {
      const mergeBase = runGit(['merge-base', baseRef, headRef], cwd).trim();
      if (mergeBase.length > 0) return mergeBase;
    } catch {
      return `${baseRef}...${headRef}`;
    }
  }
  return `${baseRef}...${headRef}`;
};

/** Creates a `ChangesetProviderAdapter` backed by local `git diff` between two refs plus working-tree changes. */
export const createLocalGitChangesetAdapter = (
  options: LocalGitChangesetAdapterOptions,
): ChangesetProviderAdapter => {
  const runGit = options.runGit ?? defaultGitRunner;

  return {
    provider: 'local-git',
    async getChangeset(ref: ChangesetRef): Promise<ChangesetInput> {
      if (ref.provider !== 'local-git') {
        throw new Error(`LocalGitChangesetAdapter cannot handle provider "${ref.provider}".`);
      }

      const baseRef = ref.baseRef ?? VCS_DEFAULTS.baseRef;
      const headRef = ref.headRef ?? VCS_DEFAULTS.headRef;
      const diffTarget = resolveDiffTarget(runGit, options.cwd, baseRef, headRef);

      const headBranch = runGit(['rev-parse', '--abbrev-ref', headRef], options.cwd).trim();
      const numstat = runGit(['diff', '--numstat', diffTarget], options.cwd);
      const rawDiff = runGit(['diff', '-U0', diffTarget], options.cwd);
      const patches = parseDiffPatchesByFile(rawDiff);

      const changedFiles: ChangesetFileDiff[] = [];
      const seenPaths = new Set<string>();
      for (const line of numstat.split('\n')) {
        if (!line.trim()) continue;
        const [addRaw, delRaw, ...rest] = line.split('\t');
        const filePath = rest.join('\t').trim();
        if (!filePath) continue;

        seenPaths.add(filePath);
        const additions = addRaw === '-' ? 0 : Number(addRaw) || 0;
        const deletions = delRaw === '-' ? 0 : Number(delRaw) || 0;
        const patch = patches.get(filePath);
        changedFiles.push({
          path: filePath,
          additions,
          deletions,
          ...(patch === undefined ? {} : { patch }),
        });
      }

      if (headRef === VCS_DEFAULTS.headRef) {
        let untrackedRaw = '';
        try {
          untrackedRaw = runGit(['ls-files', '--others', '--exclude-standard'], options.cwd);
        } catch {
          untrackedRaw = '';
        }
        for (const rawPath of untrackedRaw.split('\n')) {
          const filePath = rawPath.trim();
          if (!filePath || seenPaths.has(filePath)) continue;
          seenPaths.add(filePath);
          changedFiles.push(buildUntrackedFileDiff(options.cwd, filePath));
        }
      }

      return {
        provider: 'local-git',
        title: options.title,
        body: options.body,
        ...(options.author === undefined ? {} : { author: options.author }),
        headBranch,
        baseBranch: baseRef,
        labels: options.labels ?? [],
        changedFiles,
      };
    },
  };
};
