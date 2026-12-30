/** Schema version for all API surface snapshot, diff, and compliance artifacts. */
export const API_SURFACE_SCHEMA_VERSION = '1.0.0' as const;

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

/** Typed error codes emitted by API surface extraction, diffing, and SemVer gates. */
export type ApiSurfaceErrorCode =
  | 'INVALID_DTS_INPUT'
  | 'INVALID_SEMVER_VERSION'
  | 'SEMVER_COMPLIANCE_FAILED';

/** Typed error thrown on invalid `.d.ts` input or SemVer compliance failures. */
export class ApiSurfaceError extends Error {
  public readonly code: ApiSurfaceErrorCode;
  public readonly details?: Readonly<Record<string, unknown>>;

  public constructor(
    code: ApiSurfaceErrorCode,
    message: string,
    details?: Readonly<Record<string, unknown>>,
  ) {
    super(message);
    this.name = 'ApiSurfaceError';
    this.code = code;
    if (details !== undefined) this.details = details;
  }
}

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
  readonly schemaVersion: typeof API_SURFACE_SCHEMA_VERSION;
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
  readonly schemaVersion: typeof API_SURFACE_SCHEMA_VERSION;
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
  readonly schemaVersion: typeof API_SURFACE_SCHEMA_VERSION;
  readonly ok: boolean;
  readonly baseVersion: string;
  readonly proposedVersion: string;
  readonly actualBump: SemverBump;
  readonly requiredBump: SemverBump;
  readonly waived: boolean;
  readonly waiverReason: string | null;
  readonly reason: string;
}
