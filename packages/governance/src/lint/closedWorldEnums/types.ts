import type { InvariantRatchetMode } from '@build-once-spa/contracts/governance';
import type * as TsModule from 'typescript';

/** Enforcement mode for `lint.closedWorldEnums` AST checks. */
export type ClosedWorldEnumsMode = InvariantRatchetMode;

/** Configuration for `lint.closedWorldEnums` static enforcement. */
export interface LintClosedWorldEnumsConfig {
  readonly mode?: ClosedWorldEnumsMode;
}

/** Fully resolved `lint.closedWorldEnums` policy consumed by `runRfcLint`. */
export interface ResolvedLintClosedWorldEnumsConfig {
  readonly mode: ClosedWorldEnumsMode;
}

/** Result returned by `checkClosedWorldEnums`. */
export interface ClosedWorldEnumsCheckResult {
  readonly warnings: readonly string[];
  readonly violations: readonly string[];
  readonly filesChecked: number;
}

/** Parsed source file with workspace-relative path and owning package root. */
export interface ParsedSourceFile {
  readonly filePath: string;
  readonly relPath: string;
  readonly packageRoot: string;
  readonly sf: TsModule.SourceFile;
}

/** Exported closed-world string-literal union type discovered in a package. */
export interface DiscoveredUnion {
  readonly packageRoot: string;
  readonly typeName: string;
  readonly literals: readonly string[];
  readonly relPath: string;
  readonly line: number;
}

/** Frozen `as const` enum-object and its derived union type aliases. */
export interface DiscoveredFrozenEnum {
  readonly packageRoot: string;
  readonly objName: string;
  readonly derivedTypeNames: readonly string[];
  readonly values: readonly string[];
  readonly keyByValue: ReadonlyMap<string, string>;
  readonly filePath: string;
}
