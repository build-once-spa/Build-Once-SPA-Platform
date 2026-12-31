import type { MERMAID_CHECK_MODE, MERMAID_VIOLATION_CODE } from './enums.ts';

/** Enforcement mode type for `mermaid-mobile-safe`. */
export type MermaidCheckMode = (typeof MERMAID_CHECK_MODE)[keyof typeof MERMAID_CHECK_MODE];

/** Violation code type emitted by `checkMermaidMobileSafe`. */
export type MermaidViolationCode = (typeof MERMAID_VIOLATION_CODE)[keyof typeof MERMAID_VIOLATION_CODE];

/** Individual Android/mobile-unsafe Mermaid violation finding. */
export interface MermaidViolation {
  readonly file: string;
  readonly line: number;
  readonly code: MermaidViolationCode;
  readonly message: string;
}

/** Options accepted by `checkMermaidMobileSafe`. */
export interface MermaidMobileSafeOptions {
  readonly mode?: MermaidCheckMode;
  readonly skipDirs?: ReadonlySet<string>;
}

/** Summary report returned by `checkMermaidMobileSafe`. */
export interface MermaidMobileSafeResult {
  readonly ok: boolean;
  readonly filesScanned: number;
  readonly blocksScanned: number;
  readonly violations: readonly MermaidViolation[];
  readonly warnings: readonly MermaidViolation[];
}
