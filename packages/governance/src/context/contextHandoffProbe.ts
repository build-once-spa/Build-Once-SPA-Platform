import { execFileSync } from 'node:child_process';
import { STDIO_MODE } from '@build-once-spa/contracts/cli';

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

const run = (file: string, args: readonly string[], cwd: string): string | undefined => {
  try {
    return execFileSync(file, [...args], {
      cwd,
      encoding: 'utf8',
      stdio: [STDIO_MODE.IGNORE, STDIO_MODE.PIPE, STDIO_MODE.IGNORE],
    }).trim();
  } catch {
    // Probe failures degrade to "unknown" rather than failing the ledger.
    return undefined;
  }
};

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

const parsePrs = (repo: string, json: string): HandoffPr[] => {
  const parsed: unknown = JSON.parse(json);
  if (!Array.isArray(parsed)) return [];

  return parsed.filter(isRecord).map((pr) => {
    const rawLabels = Array.isArray(pr['labels']) ? pr['labels'] : [];
    const labelNames = rawLabels
      .filter(isRecord)
      .map((l) => (typeof l['name'] === 'string' ? l['name'] : ''))
      .filter(Boolean);

    return {
      repo,
      number: typeof pr['number'] === 'number' ? pr['number'] : 0,
      title: typeof pr['title'] === 'string' ? pr['title'] : '',
      branch: typeof pr['headRefName'] === 'string' ? pr['headRefName'] : '',
      deliveryState: labelNames.find((n) => n.startsWith('delivery:')) ?? 'unlabeled',
    };
  });
};

/** Default probe backed by the local `git` and `gh` binaries. */
export const defaultHandoffProbe: HandoffProbe = {
  currentBranch: (rootDir) => run('git', ['rev-parse', '--abbrev-ref', 'HEAD'], rootDir),
  headSha: (rootDir) => run('git', ['rev-parse', '--short', 'HEAD'], rootDir),
  isDirty: (rootDir) => (run('git', ['status', '--porcelain'], rootDir) ?? '') !== '',
  listOpenPrs: (repo) => {
    const out = run('gh', [
      'pr',
      'list',
      '--repo',
      repo,
      '--state',
      'open',
      '--json',
      'number,title,headRefName,labels',
    ], '.');

    return out === undefined ? undefined : parsePrs(repo, out);
  },
};
