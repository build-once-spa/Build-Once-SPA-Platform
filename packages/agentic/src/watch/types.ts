import type { AdaptivePollConfig } from './adaptivePoll.ts';

/** Result from invoking one `gh` CLI command. */
export interface GhCommandResult {
  readonly exitCode: number;
  readonly stdout: string;
  readonly stderr: string;
}

/** Injectable `gh` command runner used by `watch-checks` for deterministic tests. */
export type GhCommandRunner = (args: readonly string[]) => GhCommandResult | Promise<GhCommandResult>;

/** Snapshot entry emitted by `gh pr checks --json name,bucket,link,workflow`. */
export interface PrCheckSnapshot {
  readonly name: string;
  readonly bucket: string;
  readonly link?: string;
  readonly workflow?: string;
}

/** Options controlling PR check watching and failure classification. */
export interface WatchChecksOptions {
  readonly repo: string;
  readonly pr: number;
  readonly failFast: boolean;
  readonly runner: GhCommandRunner;
  readonly adaptive?: boolean;
  readonly pollConfig?: Partial<AdaptivePollConfig>;
  readonly now?: () => number;
  readonly sleep?: (ms: number) => Promise<void>;
}

/** Deterministic classification of the watched PR check outcome. */
export type WatchChecksClassification = 'pass' | 'metadata-only' | 'code-failure' | 'runner-error';

/** Structured outcome of watching a PR's checks and triaging the first failure. */
export interface WatchChecksResult {
  readonly ok: boolean;
  readonly repo: string;
  readonly pr: number;
  readonly failFast: boolean;
  readonly classification: WatchChecksClassification;
  readonly checks: readonly PrCheckSnapshot[];
  readonly failedChecks: readonly PrCheckSnapshot[];
  readonly diagnostics: string;
  readonly message: string;
  readonly pollCount?: number;
}
