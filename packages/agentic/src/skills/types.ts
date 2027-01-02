import type { SkillExposeScope, SkillSourceKind } from './skillEnums.ts';

/** Metadata describing one universal bundled skill inside `@build-once-spa/agentic`. */
export interface BundledSkillEntry {
  readonly name: string;
  readonly description: string;
  readonly entry: string;
  readonly scripts?: readonly string[];
}

/** Manifest describing the bundled universal skills catalog (`skills/manifest.json`). */
export interface BundledSkillsManifest {
  readonly schemaVersion: string;
  readonly version: string;
  readonly name: string;
  readonly skills: readonly BundledSkillEntry[];
}

/** Options for installing or drift-checking bundled skills against a target skills directory. */
export interface InstallBundledSkillsOptions {
  readonly targetDir: string;
  readonly skills?: readonly string[];
  readonly dryRun?: boolean;
  readonly check?: boolean;
}

/** Deterministic summary returned after installing or checking bundled skills. */
export interface InstallBundledSkillsReport {
  readonly ok: boolean;
  readonly targetDir: string;
  readonly installed: readonly string[];
  readonly upToDate: readonly string[];
  readonly drifted: readonly string[];
}

/** Structured compatibility constraints parsed from `SKILL.md` frontmatter. */
export interface SkillCompatibilitySpec { readonly minNode?: string; readonly harnesses?: readonly string[]; readonly requiredBins?: readonly string[]; readonly requiredPackages?: readonly string[]; readonly os?: readonly string[]; readonly networkRequired?: boolean; }
/** Parsed `agentskills.io` `SKILL.md` YAML frontmatter metadata. */
export interface SkillFrontmatter { readonly name: string; readonly description: string; readonly license?: string; readonly compatibility?: string | SkillCompatibilitySpec; readonly metadata?: Readonly<Record<string, string>>; readonly allowedTools?: readonly string[]; }
/** Outcome returned by `parseSkillFrontmatter`. */
export interface SkillFrontmatterParseResult { readonly ok: boolean; readonly frontmatter?: SkillFrontmatter; readonly compatibility: SkillCompatibilitySpec; readonly body: string; readonly errors: readonly string[]; }
/** Runtime context used to evaluate `SkillCompatibilitySpec` constraints. */
export interface SkillCompatibilityContext { readonly nodeVersion?: string; readonly platform?: string; readonly harnessId?: string; readonly offline?: boolean; readonly hasBin?: (bin: string) => boolean; readonly hasPackage?: (pkg: string) => boolean; }
export type { SkillSourceKind };
/** Discovered skill descriptor produced by a `SkillProvider`. */
export interface DiscoveredSkill { readonly name: string; readonly description: string; readonly dir: string; readonly entryPath: string; readonly sourceKind: SkillSourceKind; readonly packageName?: string; readonly frontmatter: SkillFrontmatter; readonly compatibility: SkillCompatibilitySpec; }
/** Lazy skill discovery provider (zero side effects until `discover()` runs). */
export interface SkillProvider { readonly kind: SkillSourceKind; readonly label: string; readonly discover: () => readonly DiscoveredSkill[]; }
/** Composable multi-layer skill discovery registry. */
export interface SkillRegistry { readonly providers: readonly SkillProvider[]; readonly discover: () => readonly DiscoveredSkill[]; readonly list: (names?: readonly string[]) => readonly DiscoveredSkill[]; readonly get: (name: string) => DiscoveredSkill | undefined; }
/** Options configuring multi-layer skill discovery. */
export interface SkillRegistryOptions { readonly rootDir?: string; readonly storeDir?: string; readonly homeDir?: string; readonly fromDirs?: readonly string[]; readonly env?: NodeJS.ProcessEnv; }
/** Pure data descriptor for a package in `DEFAULT_SKILL_PACK`. */
export interface DefaultSkillPackEntry { readonly packageName: string; readonly skills: readonly string[]; readonly optional?: boolean; }
/** Result and runner signature for isolated store package manager commands. */
export interface SkillCommandResult { readonly status: number; readonly stdout: string; readonly stderr: string; }
export type SkillCommandRunner = (cmd: string, args: readonly string[], cwd: string) => SkillCommandResult;
/** Options for bootstrapping the isolated skill store. */
export interface SkillBootstrapOptions { readonly storeDir?: string; readonly homeDir?: string; readonly env?: NodeJS.ProcessEnv; readonly registry?: string; readonly packages?: readonly string[]; readonly dryRun?: boolean; readonly runCommand?: SkillCommandRunner; }
/** Report emitted by `bootstrapSkillStore`. */
export interface SkillBootstrapResult { readonly ok: boolean; readonly dryRun: boolean; readonly storeDir: string; readonly packages: readonly string[]; readonly command: readonly string[]; readonly stderr?: string; }
export type { SkillExposeScope };
export type SkillExposeMode = 'copy' | 'symlink';
/** Options for exposing discovered skills to harness target directories. */
export interface SkillExposeOptions extends SkillRegistryOptions { readonly harnesses?: readonly string[] | 'all'; readonly targetDir?: string; readonly projectDir?: string; readonly scope?: SkillExposeScope; readonly mode?: SkillExposeMode; readonly skills?: readonly string[]; readonly prune?: boolean; readonly dryRun?: boolean; readonly check?: boolean; readonly includeSharedAgentsDir?: boolean; readonly compatibilityContext?: SkillCompatibilityContext; }
/** Compatibility skip entry recorded when a skill does not match a target harness. */
export interface SkillExposeSkipped { readonly name: string; readonly reasons: readonly string[]; }
/** Per-harness or per-target exposure report. */
export interface SkillExposeTargetReport { readonly harness: string; readonly targetDir: string; readonly scope: SkillExposeScope; readonly mode: SkillExposeMode; readonly ok: boolean; readonly exposed: readonly string[]; readonly upToDate: readonly string[]; readonly drifted: readonly string[]; readonly pruned: readonly string[]; readonly skipped: readonly SkillExposeSkipped[]; }
/** Aggregate report emitted by `exposeSkills` and `syncSkills`. */
export interface SkillExposeReport { readonly ok: boolean; readonly dryRun: boolean; readonly check: boolean; readonly targets: readonly SkillExposeTargetReport[]; }
/** Diagnostic issue emitted by `runSkillsDoctor`. */
export interface SkillDoctorIssue { readonly skill: string; readonly severity: 'warn' | 'error'; readonly reasons: readonly string[]; }
/** Diagnostic summary returned by `runSkillsDoctor`. */
export interface SkillDoctorReport { readonly ok: boolean; readonly strict: boolean; readonly storeDir: string; readonly discoveredCount: number; readonly compatibleCount: number; readonly issues: readonly SkillDoctorIssue[]; }
/** Combined options for 3-layer `syncSkills` (`bootstrap` + `expose`). */
export interface SkillSyncOptions extends SkillExposeOptions { readonly installDefaults?: boolean; readonly registryUrl?: string; readonly packages?: readonly string[]; readonly runCommand?: SkillCommandRunner; }
/** Combined report emitted by 3-layer `syncSkills`. */
export interface SkillSyncReport { readonly ok: boolean; readonly bootstrap?: SkillBootstrapResult; readonly expose: SkillExposeReport; }
