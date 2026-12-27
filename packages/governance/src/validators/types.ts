/** Category of a deterministic validator in `@build-once-spa/governance` or `@build-once-spa/deploy-cli`. */
export type DeterministicValidatorCategory =
  | 'lint'
  | 'coverage'
  | 'rfc'
  | 'changeset'
  | 'tracker'
  | 'security-privacy'
  | 'browser-ui'
  | 'live-origin';

/** Individual finding emitted by `runPublishSafetyAudit`. */
export interface PublishSafetyFinding {
  readonly file: string;
  readonly line?: number;
  readonly category: 'forbidden-file' | 'secret-pattern' | 'workstation-path' | 'forbidden-term';
  readonly severity: 'error' | 'warning';
  readonly message: string;
}

/** Options accepted by `runPublishSafetyAudit`. */
export interface PublishSafetyAuditOptions {
  readonly rootDir: string;
  readonly strict?: boolean;
  readonly includeTests?: boolean;
  readonly forbiddenTerms?: readonly string[];
  readonly skipDirs?: readonly string[];
  readonly allowlistFiles?: readonly string[];
}

/** Structured report returned by `runPublishSafetyAudit`. */
export interface PublishSafetyAuditReport {
  readonly ok: boolean;
  readonly strict: boolean;
  readonly filesScanned: number;
  readonly errorCount: number;
  readonly warningCount: number;
  readonly findings: readonly PublishSafetyFinding[];
}

/** Inventory descriptor for a consolidated deterministic validator across the platform. */
export interface DeterministicValidatorEntry {
  readonly id: string;
  readonly package: '@build-once-spa/governance' | '@build-once-spa/deploy-cli';
  readonly command?: string;
  readonly exportName: string;
  readonly category: DeterministicValidatorCategory;
  readonly deterministic: true;
  readonly description: string;
}
