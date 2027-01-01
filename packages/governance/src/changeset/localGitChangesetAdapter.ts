import { execFileSync } from 'node:child_process';
import type { ChangesetFileDiff, ChangesetInput, ChangesetProviderAdapter, ChangesetRef } from './types.ts';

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

const defaultGitRunner: GitRunner = (args, cwd) =>
  execFileSync('git', [...args], { cwd, encoding: 'utf8' });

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
    currentBranch = runGit(['rev-parse', '--abbrev-ref', 'HEAD'], cwd).trim();
  } catch {
    currentBranch = null;
  }

  for (const candidate of ['origin/main', 'main'] as const) {
    try {
      runGit(['rev-parse', '--verify', '--quiet', candidate], cwd);
      return { isGitRepo: true, baseRef: candidate, currentBranch };
    } catch {
      continue;
    }
  }

  return { isGitRepo: true, baseRef: null, currentBranch };
};

const parseDiffPatchesByFile = (rawDiff: string): Map<string, string> => {
  const patches = new Map<string, string>();
  const sections = rawDiff.split(/^diff --git /m).slice(1);

  for (const section of sections) {
    const header = section.split('\n', 1)[0] ?? '';
    const match = /\sb\/(.+)$/.exec(header);
    if (match?.[1]) patches.set(match[1].trim(), section);
  }

  return patches;
};

/** Creates a `ChangesetProviderAdapter` backed by local `git diff` between two refs. */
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

      const baseRef = ref.baseRef ?? 'origin/main';
      const headRef = ref.headRef ?? 'HEAD';
      const range = `${baseRef}...${headRef}`;

      const headBranch = runGit(['rev-parse', '--abbrev-ref', headRef], options.cwd).trim();
      const numstat = runGit(['diff', '--numstat', range], options.cwd);
      const rawDiff = runGit(['diff', '-U0', range], options.cwd);
      const patches = parseDiffPatchesByFile(rawDiff);

      const changedFiles: ChangesetFileDiff[] = [];
      for (const line of numstat.split('\n')) {
        if (!line.trim()) continue;
        const [addRaw, delRaw, ...rest] = line.split('\t');
        const filePath = rest.join('\t').trim();
        if (!filePath) continue;

        const additions = addRaw === '-' ? 0 : Number(addRaw) || 0;
        const deletions = delRaw === '-' ? 0 : Number(delRaw) || 0;
        const patch = patches.get(filePath);
        changedFiles.push({ path: filePath, additions, deletions, ...(patch === undefined ? {} : { patch }) });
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
