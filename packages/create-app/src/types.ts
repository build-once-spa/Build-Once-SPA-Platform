/** Supported thin SPA framework presets. */
export type SpaFramework = 'react' | 'vue' | 'zero-dep';

/** Supported bundler modes for generated SPAs. */
export type SpaBundler = 'vite' | 'webpack' | 'tsc-esm';

/** Supported deployment target presets. */
export type DeployTarget = 'firebase' | 'github-pages' | 'cloudflare' | 'aws-cdk' | 'none';

/** Supported governance configuration modes. */
export type GovernanceMode = 'minimal' | 'strict';

/** Supported agentic context integration modes. */
export type AgenticMode = 'none' | 'base';

/** Canonical living template repository preset identifiers. */
export type LivingTemplatePresetId =
  | 'template-spa-react'
  | 'template-spa-vue'
  | 'template-spa-zero-dep';

/** User-provided or programmatic scaffold input options. */
export interface ScaffoldOptions {
  readonly appName?: string;
  readonly framework?: SpaFramework;
  readonly bundler?: SpaBundler;
  readonly deploy?: DeployTarget;
  readonly governance?: GovernanceMode;
  readonly agentic?: AgenticMode;
  readonly preset?: LivingTemplatePresetId;
}

/** Fully resolved, deterministic scaffold configuration. */
export interface ResolvedScaffoldConfig {
  readonly appName: string;
  readonly framework: SpaFramework;
  readonly bundler: SpaBundler;
  readonly deploy: DeployTarget;
  readonly governance: GovernanceMode;
  readonly agentic: AgenticMode;
  readonly preset?: LivingTemplatePresetId;
}

/** Single deterministic file entry in a scaffold plan. */
export interface PlannedFile {
  readonly path: string;
  readonly content: string;
}

/** Pure zero-side-effect output of `planScaffold`. */
export interface ScaffoldPlan {
  readonly config: ResolvedScaffoldConfig;
  readonly files: readonly PlannedFile[];
}

/** Single drift entry reported by `--check-sync`. */
export interface DriftEntry {
  readonly path: string;
  readonly kind: 'missing' | 'modified' | 'extra';
}

/** Result of comparing an existing directory against a deterministic scaffold plan. */
export interface SyncCheckResult {
  readonly inSync: boolean;
  readonly targetDir: string;
  readonly config: ResolvedScaffoldConfig;
  readonly drift: readonly DriftEntry[];
}

/** Result of writing a scaffold plan to disk. */
export interface WriteScaffoldResult {
  readonly targetDir: string;
  readonly config: ResolvedScaffoldConfig;
  readonly writtenFiles: readonly string[];
  readonly dryRun: boolean;
}

/** Optional I/O and environment hooks for testing CLI dispatch without TTY. */
export interface CliContext {
  readonly cwd: string;
  readonly isTty?: boolean;
  readonly promptAnswer?: (question: string) => Promise<string>;
}

/** Structured CLI response envelope matching platform CLI conventions. */
export interface CliResponse {
  readonly ok: boolean;
  readonly exitCode: number;
  readonly rawText?: string;
  readonly body?: {
    readonly message?: string;
    readonly data?: unknown;
  };
}
