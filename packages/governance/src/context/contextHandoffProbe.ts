import { execFileSync } from 'node:child_process';

/** An open pull request as surfaced in the handoff ledger. */
export interface HandoffPr {
  readonly repo: string;
  readonly number: number;
  readonly title: string;
  readonly branch: string;
  readonly deliveryState: string;
}

/** Injectable git/gh probe so handoff generation is testable without a network or repo. */
export interface HandoffProbe {
  currentBranch(rootDir: string): string | undefined;
  headSha(rootDir: string): string | undefined;
  isDirty(rootDir: string): boolean;
  /** Returns `undefined` when gh is unavailable or unauthenticated. */
  listOpenPrs(repo: string): readonly HandoffPr[] | undefined;
}

function run(file: string, args: readonly string[], cwd: string): string | undefined {
  try {
    return execFileSync(file, [...args], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    // Probe failures degrade to "unknown" rather than failing the ledger.
    return undefined;
  }
}

interface GhPrJson {
  readonly number: number;
  readonly title: string;
  readonly headRefName: string;
  readonly labels: readonly { readonly name: string }[];
}

function parsePrs(repo: string, json: string): HandoffPr[] {
  const prs = JSON.parse(json) as GhPrJson[];

  return prs.map((pr) => ({
    repo,
    number: pr.number,
    title: pr.title,
    branch: pr.headRefName,
    deliveryState: pr.labels.map((l) => l.name).find((n) => n.startsWith('delivery:')) ?? 'unlabeled',
  }));
}

/** Default probe backed by the local `git` and `gh` binaries. */
export const defaultHandoffProbe: HandoffProbe = {
  currentBranch: (rootDir) => run('git', ['rev-parse', '--abbrev-ref', 'HEAD'], rootDir),
  headSha: (rootDir) => run('git', ['rev-parse', '--short', 'HEAD'], rootDir),
  isDirty: (rootDir) => (run('git', ['status', '--porcelain'], rootDir) ?? '') !== '',
  listOpenPrs: (repo) => {
    const out = run('gh', ['pr', 'list', '--repo', repo, '--state', 'open', '--json', 'number,title,headRefName,labels'], '.');

    return out === undefined ? undefined : parsePrs(repo, out);
  },
};
