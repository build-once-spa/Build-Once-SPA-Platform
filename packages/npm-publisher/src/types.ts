import type { ConsumerSyncMode } from './config/policyEnums.ts';
import type { PublishAction, PublishResultStatus } from './config/publishEnums.ts';
import type { ProvenanceMode, RegistryAccess } from './config/registryEnums.ts';
import type { ResolvedPublishPolicyProfile, SignaturePolicyMode } from './policy/types.ts';

export type {
  ConsumerSyncMode,
  ProvenanceMode,
  PublishAction,
  PublishResultStatus,
  RegistryAccess,
};

/** Normalized, immutable npm registry endpoint and publish policy settings. */
export interface NpmRegistryConfig {
  readonly registryUrl: string;
  readonly scope: string | null;
  readonly authTokenEnv: string;
  readonly access: RegistryAccess;
  readonly tag: string;
  readonly provenance: boolean;
  readonly provenanceMode?: ProvenanceMode;
}

/** Caller overrides and optional env map resolved into an `NpmRegistryConfig`. */
export interface CreateRegistryConfigOptions {
  registryUrl?: string;
  scope?: string | null;
  authTokenEnv?: string;
  access?: RegistryAccess;
  tag?: string;
  provenance?: boolean | ProvenanceMode;
  env?: Readonly<Record<string, string | undefined>>;
}

/** Subset of `package.json` fields inspected during discovery, dependency rewriting, and validation. */
export interface PackageManifestLike {
  name?: string;
  version?: string;
  private?: boolean;
  main?: string;
  types?: string;
  exports?: Record<string, unknown>;
  files?: string[];
  license?: string;
  dependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  publishConfig?: { access?: string; registry?: string; tag?: string; provenance?: boolean };
}

/** Publishable workspace package discovered on disk along with its internal graph dependencies. */
export interface DiscoveredPackage {
  readonly name: string;
  readonly version: string;
  readonly dir: string;
  readonly manifestPath: string;
  readonly manifest: PackageManifestLike;
  readonly internalDependencies: ReadonlyArray<string>;
}

/** Per-package topological publish decision (`publish`, `skip-existing`, or `invalid`) with diagnostics. */
export interface PublishPlanEntry {
  readonly name: string;
  readonly version: string;
  readonly dir: string;
  readonly action: PublishAction;
  readonly reason: string;
  readonly internalDependencies: ReadonlyArray<string>;
  readonly validationErrors: ReadonlyArray<string>;
  readonly provenance?: boolean;
  readonly effectiveVersion?: string;
  readonly distTag?: string;
  readonly signaturePolicy?: SignaturePolicyMode;
}

/** Complete validated, topologically ordered publish plan targeting a configured npm registry. */
export interface PublishPlan {
  readonly ok: boolean;
  readonly registry: NpmRegistryConfig;
  readonly policy?: ResolvedPublishPolicyProfile;
  readonly entries: ReadonlyArray<PublishPlanEntry>;
  readonly counts: {
    readonly total: number;
    readonly publish: number;
    readonly skipExisting: number;
    readonly invalid: number;
  };
}

/** Captured exit code and stdio streams returned by a subprocess command runner. */
export interface CommandRunnerResult {
  readonly ok: boolean;
  readonly code: number;
  readonly stdout: string;
  readonly stderr: string;
}

export type CommandRunner = (
  command: string,
  args: ReadonlyArray<string>,
  options: { cwd: string; env: Record<string, string | undefined> },
) => Promise<CommandRunnerResult>;

export type FetchLike = (
  url: string,
  init?: { headers?: Record<string, string> },
) => Promise<{ status: number; ok: boolean; json(): Promise<unknown> }>;

/** Execution outcome for a single package processed during `executePublishPlan`. */
export interface PublishResultEntry {
  readonly name: string;
  readonly version: string;
  readonly status: PublishResultStatus;
  readonly registryUrl: string;
  readonly reason?: string;
}

/** Aggregated publish run report summarizing every package outcome and dry-run status. */
export interface PublishReport {
  readonly ok: boolean;
  readonly dryRun: boolean;
  readonly registryUrl: string;
  readonly results: ReadonlyArray<PublishResultEntry>;
}

/** Generated consumer `dependencies` map, scoped `.npmrc`, and any versions absent on the registry. */
export interface ConsumerDependencySyncReport {
  readonly ok: boolean;
  readonly registryUrl: string;
  readonly scope: string | null;
  readonly npmrc: string;
  readonly dependencies: Record<string, string>;
  readonly missingOnRegistry: ReadonlyArray<string>;
}
