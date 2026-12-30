/** Timing and exit status recorded for one verification command execution. */
export interface TimedCommandResult {
  readonly command: string;
  readonly ok: boolean;
  readonly exitCode: number | null;
  readonly durationMs: number;
}

/** Detected DX verification scripts and timed command totals for one repository. */
export interface RepoDxLatencyExtendedMetrics {
  readonly availableScripts: {
    readonly typecheck: string | null;
    readonly build: string | null;
    readonly test: string | null;
  };
  readonly timedCommandCount: number;
  readonly totalDurationMs: number;
}

/** Lint violation/warning rule counts and `*Like` interface escape-hatch totals. */
export interface RepoLintExtendedMetrics {
  readonly lintOk: boolean;
  readonly violationCount: number;
  readonly warningCount: number;
  readonly violationsByRule: Readonly<Record<string, number>>;
  readonly warningsByRule: Readonly<Record<string, number>>;
  readonly likeInterfaceCount: number;
}

/** Runtime and Smart TV bundle budget indicators for one repository. */
export interface RepoRuntimeBudgetsExtendedMetrics {
  readonly hasBenchTvScript: boolean;
  readonly hasBenchContainerScript: boolean;
  readonly distLibGzipKb: number | null;
  readonly smartTvCapKb: number;
  readonly distLibUnderSmartTvCap: boolean | null;
  readonly containerEagerGzipKb: number | null;
  readonly containerEagerCapKb: number;
}

/** Test file count and optional coverage summary percentages for one repository. */
export interface RepoTestHealthExtendedMetrics {
  readonly testFileCount: number;
  readonly coverageLinesPct: number | null;
  readonly coverageBranchesPct: number | null;
  readonly coverageFuncsPct: number | null;
}

/** AI context file presence and L0 token estimate metrics for one repository. */
export interface RepoAiContextExtendedMetrics {
  readonly hasAiDir: boolean;
  readonly agentsMdBytes: number;
  readonly geminiMdBytes: number;
  readonly agentsEstTokens: number;
}

/** Additive extended metrics payload captured when `--extended` is enabled. */
export interface RepoExtendedMetrics {
  readonly dxLatency: RepoDxLatencyExtendedMetrics;
  readonly lint: RepoLintExtendedMetrics;
  readonly runtimeBudgets: RepoRuntimeBudgetsExtendedMetrics;
  readonly testHealth: RepoTestHealthExtendedMetrics;
  readonly aiContext: RepoAiContextExtendedMetrics;
}
