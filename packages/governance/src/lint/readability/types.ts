import type { InvariantRatchetMode } from '@build-once-spa/contracts/governance';

type AntiGolfMode = InvariantRatchetMode;

/** Configuration for the deterministic anti-golfing AST check (`lint.readability.antiGolf`). */
export interface AntiGolfConfig {
  readonly mode?: AntiGolfMode;
  readonly maxLineLength?: number;
}

/** Fully resolved anti-golfing configuration. */
export interface ResolvedAntiGolfConfig {
  readonly mode: AntiGolfMode;
  readonly maxLineLength: number;
}

/** Stable rule codes emitted by `checkAntiGolf`. */
export type AntiGolfRuleCode =
  | 'MULTI_STMT_LINE'
  | 'THROWAWAY_TUPLE_DESTRUCTURE'
  | 'MAX_LINE_LENGTH'
  | 'CRAMPED_BLOCK_OR_LITERAL'
  | 'DEAD_VOID_OR_TRUTHY_FALLBACK';

/** Options controlling modular and formatting-invariant LOC calculation. */
export interface ModularLocOptions {
  readonly excludeImportsAndJsDoc?: boolean;
  readonly useFormattingInvariantLoc?: boolean;
}

/** Breakdown of raw, modular, logical AST, and effective LOC for one TypeScript file. */
export interface ModularLocMetric {
  readonly rawLoc: number;
  readonly modularLoc: number;
  readonly logicalAstLoc: number;
  readonly effectiveLoc: number;
}
