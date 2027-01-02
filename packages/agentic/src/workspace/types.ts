import type { FindingSeverity } from '@build-once-spa/contracts/governance';

/** Logical architectural tier of a repository within a multi-repo workspace. */
export type WorkspaceRepoTier = 'core' | 'consumer' | 'infra' | 'docs';

/** Lifecycle stage at which a declarative workspace verification gate executes. */
export type WorkspaceGateStage = 'pre-edit' | 'verify' | 'pre-pr' | 'post-deploy';

/** Severity level of a workspace schema or generation validation finding. */
export type WorkspaceFindingSeverity = FindingSeverity;

/** Structured repository entry in an `aiContext.workspace` topology declaration. */
export interface WorkspaceRepoEntry {
  readonly id: string;
  readonly name: string;
  readonly path: string;
  readonly role: string;
  readonly dependsOn?: readonly string[];
  readonly verifyCommand?: string;
  readonly docsPath?: string;
  readonly ownerTier?: WorkspaceRepoTier;
}

/** Consumer-injectable rule overlay surfaced in generated workspace `core.md`. */
export interface WorkspaceRuleOverlay {
  readonly id: string;
  readonly tier: 'MUST' | 'SHOULD';
  readonly summary: string;
  readonly module?: string;
  readonly anchor?: string;
}

/** Consumer-injectable verification gate overlay surfaced in `toolchain-verification.md`. */
export interface WorkspaceGateOverlay {
  readonly id: string;
  readonly name: string;
  readonly command: string;
  readonly stage: WorkspaceGateStage;
  readonly required?: boolean;
}

/** Extra named command rendered into the workspace toolchain module. */
export interface WorkspaceCommandEntry {
  readonly label: string;
  readonly command: string;
}

/** Clickable relative reference rendered into workspace L0 `core.md`. */
export interface WorkspaceRelativeLink {
  readonly label: string;
  readonly target: string;
}

/** Declarative workspace toolchain and verification gate configuration. */
export interface WorkspaceToolchainConfig {
  readonly nodeVersion?: string;
  readonly packageManager?: string;
  readonly verifyAllCommand?: string;
  readonly extraCommands?: readonly WorkspaceCommandEntry[];
  readonly gates?: readonly WorkspaceGateOverlay[];
}

/** Declarative `aiContext.workspace` configuration schema (`#301`). */
export interface AiContextWorkspaceConfig {
  readonly name: string;
  readonly description?: string;
  readonly maxL0Bytes?: number;
  readonly maxModuleBytes?: number;
  readonly repos: readonly WorkspaceRepoEntry[];
  readonly rules?: readonly WorkspaceRuleOverlay[];
  readonly toolchain?: WorkspaceToolchainConfig;
  readonly extraCoreBullets?: readonly string[];
  readonly relativeLinks?: readonly WorkspaceRelativeLink[];
}

/** Normalized workspace configuration with concrete default budgets and arrays. */
export interface NormalizedWorkspaceConfig {
  readonly name: string;
  readonly description: string;
  readonly maxL0Bytes: number;
  readonly maxModuleBytes: number;
  readonly repos: readonly WorkspaceRepoEntry[];
  readonly rules: readonly WorkspaceRuleOverlay[];
  readonly toolchain: {
    readonly nodeVersion: string;
    readonly packageManager: string;
    readonly verifyAllCommand: string;
    readonly extraCommands: readonly WorkspaceCommandEntry[];
    readonly gates: readonly WorkspaceGateOverlay[];
  };
  readonly extraCoreBullets: readonly string[];
  readonly relativeLinks: readonly WorkspaceRelativeLink[];
}

/** Machine-readable finding code emitted during workspace schema/output validation. */
export type WorkspaceValidationCode =
  | 'invalid-schema'
  | 'duplicate-repo-id'
  | 'unknown-dependency'
  | 'budget-exceeded'
  | 'broken-relative-link'
  | 'workstation-path'
  | 'unsafe-secret'
  | 'hand-typed-pin';

/** Structured validation finding emitted by workspace schema or generation checks. */
export interface WorkspaceValidationFinding {
  readonly code: WorkspaceValidationCode;
  readonly severity: WorkspaceFindingSeverity;
  readonly file: string;
  readonly message: string;
}

/** Deterministic generated Markdown files for workspace L0 core and modules. */
export interface WorkspaceGeneratedFiles {
  readonly coreMd: string;
  readonly repoMapFullMd: string;
  readonly toolchainVerificationMd: string;
}

/** Exact UTF-8 byte measurements against configured workspace ceilings. */
export interface WorkspaceByteMetrics {
  readonly coreBytes: number;
  readonly maxL0Bytes: number;
  readonly repoMapBytes: number;
  readonly toolchainBytes: number;
  readonly maxModuleBytes: number;
}

/** Options controlling workspace generation, relative link verification, and disk writes. */
export interface WorkspaceGenerateOptions {
  readonly rootDir?: string;
  readonly outputDir?: string;
  readonly verifyRelativeLinksOnDisk?: boolean;
  readonly write?: boolean;
}

/** Complete output returned by `generateWorkspaceContext`. */
export interface WorkspaceGenerationResult {
  readonly ok: boolean;
  readonly config: NormalizedWorkspaceConfig;
  readonly files: WorkspaceGeneratedFiles;
  readonly metrics: WorkspaceByteMetrics;
  readonly findings: readonly WorkspaceValidationFinding[];
}
