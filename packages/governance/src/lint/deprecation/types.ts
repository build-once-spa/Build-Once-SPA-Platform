import type * as TsModule from 'typescript';
import type { DEPRECATION_CHECK_MODE, DEPRECATION_VIOLATION_CODE } from './enums.ts';

/** Enforcement mode type for `checkDeprecationDiscipline`. */
export type DeprecationCheckMode = (typeof DEPRECATION_CHECK_MODE)[keyof typeof DEPRECATION_CHECK_MODE];

/** Violation code type emitted by `checkDeprecationDiscipline`. */
export type DeprecationViolationCode = (typeof DEPRECATION_VIOLATION_CODE)[keyof typeof DEPRECATION_VIOLATION_CODE];

/** Individual deprecation discipline finding. */
export interface DeprecationViolation {
  readonly file: string;
  readonly line: number;
  readonly symbol: string;
  readonly code: DeprecationViolationCode;
  readonly message: string;
}

/** Options accepted by `checkDeprecationDiscipline`. */
export interface DeprecationDisciplineOptions {
  readonly mode?: DeprecationCheckMode;
  readonly skipDirs?: ReadonlySet<string>;
  readonly today?: string;
  readonly ts?: typeof TsModule;
}

/** Summary report returned by `checkDeprecationDiscipline`. */
export interface DeprecationDisciplineResult {
  readonly ok: boolean;
  readonly filesScanned: number;
  readonly deprecatedExportsFound: number;
  readonly violations: readonly DeprecationViolation[];
  readonly warnings: readonly DeprecationViolation[];
}
