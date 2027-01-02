import type { EnforcementSeverity } from '@build-once-spa/contracts/governance';

/** Kind of normalized artifact tracked by the agent tooling inventory. */
export type AgentToolingKind = 'skill' | 'tool' | 'task' | 'workflow';

/** Lifecycle status of an inventoried skill, tool, task, or workflow. */
export type AgentToolingStatus = 'active' | 'deprecated' | 'exempt';

/** Configurable enforcement severity for `audit-agent-tooling`. */
export type AgentToolingSeverity = EnforcementSeverity;

/** Declared RFC, manifest, or package version pin extracted from an artifact. */
export interface AgentToolingPin {
  readonly target: string;
  readonly version: string;
  readonly raw?: string;
}

/** Normalized inventory record for a skill, CLI/script tool, task runbook, or workflow. */
export interface AgentToolingRecord {
  readonly id: string;
  readonly kind: AgentToolingKind;
  readonly description?: string;
  readonly sourcePath: string;
  readonly entryPoints: readonly string[];
  readonly referencedPaths: readonly string[];
  readonly pins: readonly AgentToolingPin[];
  readonly installTargets: readonly string[];
  readonly mappedTasks: readonly string[];
  readonly status: AgentToolingStatus;
  readonly lastAudit: string | null;
  readonly frontmatterIssues?: readonly string[];
}

/** Baseline exemption record suppressing a specific finding until its ISO expiry date. */
export interface AgentToolingExemption {
  readonly target: string;
  readonly owner: string;
  readonly reason: string;
  readonly expiry: string;
}

/** Read-only source-to-installed skill directory mapping for checksum drift checks. */
export interface InstallTargetMapping {
  readonly harness: string;
  readonly sourceDir: string;
  readonly targetDir: string;
}

/** Configuration contract governing inventory discovery, pins, drift checks, and exemptions. */
export interface AgentToolingAuditConfig {
  readonly severity?: AgentToolingSeverity;
  readonly canonicalPins?: Readonly<Record<string, string>>;
  readonly skillsDirs?: readonly string[];
  readonly skillsIndexPaths?: readonly string[];
  readonly taskRunbookPaths?: readonly string[];
  readonly workflowGlobs?: readonly string[];
  readonly scriptDirs?: readonly string[];
  readonly cliCommands?: readonly string[];
  readonly installTargets?: readonly InstallTargetMapping[];
  readonly observeLedgerPath?: string;
  readonly exemptions?: readonly AgentToolingExemption[];
  readonly nearDuplicateThreshold?: number;
  readonly repeatedToolThreshold?: number;
}

/** Deterministic finding codes emitted by `runInventoryDriftChecks`. */
export type AgentToolingFindingCode =
  | 'DANGLING_PATH_REF'
  | 'DANGLING_CLI_REF'
  | 'MISSING_SKILL_FRONTMATTER'
  | 'STALE_PIN'
  | 'UNINDEXED_SKILL'
  | 'ORPHAN_SKILL'
  | 'NEAR_DUPLICATE_SKILL'
  | 'UNMAPPED_TASK_OR_WORKFLOW'
  | 'INSTALL_CHECKSUM_DRIFT'
  | 'EXPIRED_EXEMPTION'
  | 'INVALID_EXEMPTION'
  | 'OBSERVED_REPEATED_OPERATION'
  | 'OBSERVED_UNUSED_SKILL';

/** Single finding emitted by deterministic agent tooling drift checks. */
export interface AgentToolingFinding {
  readonly code: AgentToolingFindingCode;
  readonly severity: 'error' | 'warn';
  readonly targetId: string;
  readonly sourcePath?: string;
  readonly message: string;
  readonly exempted?: boolean;
}

/** Optional aggregate consumption summary from `@build-once-spa/agentic` observe ledger. */
export interface AgentToolingUsageSummary {
  readonly status: 'available' | 'unknown';
  readonly ledgerPath?: string;
  readonly sessionCount: number;
  readonly toolUsageCounts: Readonly<Record<string, number>>;
  readonly repeatedTools: readonly string[];
  readonly unusedSkills: readonly string[];
}

/** Normalized inventory snapshot produced by `scanAgentToolingInventory`. */
export interface AgentToolingInventory {
  readonly rootDir: string;
  readonly scannedAt: string;
  readonly records: readonly AgentToolingRecord[];
  readonly indexedSkillIds: readonly string[];
  readonly knownCliCommands: readonly string[];
}

/** Full audit report emitted by `auditAgentTooling`. */
export interface AgentToolingAuditReport {
  readonly schemaVersion: '1.0';
  readonly ok: boolean;
  readonly exitCode: 0 | 1 | 2;
  readonly severity: AgentToolingSeverity;
  readonly rootDir: string;
  readonly auditedAt: string;
  readonly dryRun: boolean;
  readonly inventoryCount: number;
  readonly countsByKind: Readonly<Record<AgentToolingKind, number>>;
  readonly records: readonly AgentToolingRecord[];
  readonly findings: readonly AgentToolingFinding[];
  readonly exemptedFindings: readonly AgentToolingFinding[];
  readonly usage: AgentToolingUsageSummary;
}

/** Parsed YAML-like frontmatter metadata from a `SKILL.md` document. */
export interface ParsedSkillFrontmatter {
  readonly valid: boolean;
  readonly fields: Readonly<Record<string, string>>;
  readonly missingFields: readonly string[];
  readonly body: string;
}

/** Input options accepted by `auditAgentTooling`. */
export interface AuditAgentToolingOptions {
  readonly rootDir: string;
  readonly config?: AgentToolingAuditConfig;
  readonly dryRun?: boolean;
  readonly now?: () => Date;
}
