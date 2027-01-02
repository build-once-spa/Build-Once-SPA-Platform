import type { EnforcementSeverity } from '@build-once-spa/contracts/governance';

/** Rollout mode for `RFC-005-PROD-LAUNCH-UX-FLOOR` static CSS/template checks (`warn` default, `enforce` / `off`). */
type UxFloorMode = EnforcementSeverity;

/** Configurable policy for static CSS/template UX Floor checks. */
export interface LintUxFloorConfig {
  readonly mode?: UxFloorMode;
  readonly minBaseFontSizePx?: number;
}

/** Fully resolved policy consumed by `checkUxFloorStatic`. */
export interface ResolvedLintUxFloorConfig {
  readonly mode: UxFloorMode;
  readonly minBaseFontSizePx: number;
}

/** Result returned by `checkUxFloorStatic`. */
export interface UxFloorCheckResult {
  readonly warnings: readonly string[];
  readonly violations: readonly string[];
  readonly filesChecked: number;
}
