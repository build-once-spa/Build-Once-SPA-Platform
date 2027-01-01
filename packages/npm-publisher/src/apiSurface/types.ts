import type { ApiSurfaceErrorCode } from '../config/apiSurfaceEnums.ts';
import type { PublishCliResponseType } from '../config/cliEnums.ts';

export type { ApiSurfaceErrorCode };

/** Supported declaration export kinds extracted from `.d.ts` entrypoints. */
export type ApiExportKind = 'function' | 'class' | 'interface' | 'type' | 'const' | 'enum';

/** Semantic version bump level classified from API surface changes. */
export type SemverBump = 'major' | 'minor' | 'patch' | 'none';

/** Granular change classifications for exported symbols and their members. */
export type ApiChangeKind =
  | 'removed-export'
  | 'added-export'
  | 'kind-changed'
  | 'member-removed'
  | 'member-added'
  | 'member-type-changed'
  | 'parameter-added-required'
  | 'parameter-added-optional'
  | 'parameter-removed'
  | 'parameter-type-changed'
  | 'return-type-changed'
  | 'readonly-changed'
  | 'type-changed';

/** Normalized parameter signature for an exported function. */
export interface ApiParameterSnapshot {
  readonly name: string;
  readonly optional: boolean;
  readonly rest: boolean;
  readonly type: string;
}

/** Normalized member signature for an interface, class, enum, or object type alias. */
export interface ApiMemberSnapshot {
  readonly name: string;
  readonly optional: boolean;
  readonly readonly: boolean;
  readonly type: string;
}

/** Single exported symbol captured in an API surface snapshot. */
export interface ApiExportEntry {
  readonly name: string;
  readonly kind: ApiExportKind;
  readonly signature: string;
  readonly parameters?: ReadonlyArray<ApiParameterSnapshot>;
  readonly returnType?: string;
  readonly members?: ReadonlyArray<ApiMemberSnapshot>;
  readonly deprecated?: string;
}

/** Deterministic snapshot of a package's public `.d.ts` API surface. */
export interface ApiSurfaceSnapshot {
  readonly schemaVersion: '1.0.0';
  readonly packageName?: string;
  readonly entryFile: string;
  readonly exports: ReadonlyArray<ApiExportEntry>;
}

/** Single classified change between two API surface snapshots. */
export interface ApiChangeItem {
  readonly symbol: string;
  readonly kind: ApiChangeKind;
  readonly bump: Exclude<SemverBump, 'none'>;
  readonly breaking: boolean;
  readonly message: string;
  readonly before?: string;
  readonly after?: string;
}

/** Deprecation notice extracted from `@deprecated` JSDoc tags. */
export interface DeprecationNotice {
  readonly symbol: string;
  readonly reason: string;
}

/** Deterministic API surface diff report and SemVer bump recommendation. */
export interface ApiSurfaceDiffReport {
  readonly schemaVersion: '1.0.0';
  readonly recommendedBump: SemverBump;
  readonly breaking: boolean;
  readonly summary: {
    readonly added: number;
    readonly removed: number;
    readonly changed: number;
    readonly breaking: number;
  };
  readonly changes: ReadonlyArray<ApiChangeItem>;
  readonly deprecations: ReadonlyArray<DeprecationNotice>;
}

/** Input options for evaluating SemVer compliance against an API diff report. */
export interface SemverComplianceOptions {
  readonly baseVersion: string;
  readonly proposedVersion: string;
  readonly diff: ApiSurfaceDiffReport;
  readonly waiverReason?: string;
}

/** Result of the fail-closed SemVer compliance gate. */
export interface SemverComplianceResult {
  readonly schemaVersion: '1.0.0';
  readonly ok: boolean;
  readonly baseVersion: string;
  readonly proposedVersion: string;
  readonly actualBump: SemverBump;
  readonly requiredBump: SemverBump;
  readonly waived: boolean;
  readonly waiverReason: string | null;
  readonly reason: string;
}

/** CLI response envelope returned by API surface subcommands. */
export interface ApiSurfaceCliResponse {
  readonly ok: boolean;
  readonly body: {
    readonly code: number;
    readonly type: PublishCliResponseType | ApiSurfaceErrorCode;
    readonly message: string;
    readonly data?: unknown;
  };
  readonly rawText?: string;
}
