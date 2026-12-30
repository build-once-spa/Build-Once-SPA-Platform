import type { HarnessDescriptor, HarnessId } from '#agentic/harnessConfig/types';

/** Normalized tool-call categories evaluated by the universal PreToolUse engine. */
export type ToolCallEventKind = 'shell' | 'file_write' | 'subagent_spawn' | 'remote_vcs' | 'other';

/** Platform-agnostic intermediate representation of an agent tool invocation. */
export type ToolCallEvent =
  | { readonly kind: 'shell'; readonly toolName: string; readonly command: string }
  | { readonly kind: 'file_write'; readonly toolName: string; readonly targetPath: string }
  | { readonly kind: 'subagent_spawn'; readonly toolName: string; readonly targetAgent?: string }
  | {
      readonly kind: 'remote_vcs';
      readonly toolName: string;
      readonly action: string;
      readonly labels?: readonly string[];
      readonly branch?: string;
    }
  | { readonly kind: 'other'; readonly toolName: string; readonly args?: Readonly<Record<string, unknown>> };

/** Optional pre-push verification state passed into pure PreToolUse rules. */
export interface VerifiedTreeState {
  readonly exists: boolean;
  readonly matchesActiveTree: boolean;
  readonly delegatedToGovGate?: boolean;
  readonly preSubmitValidated?: boolean;
}

/** Canonical request evaluated by `evaluatePreToolUse`. */
export interface PreToolUseRequest {
  readonly harnessId?: HarnessId | (string & {});
  readonly event: ToolCallEvent;
  readonly assistantText?: string;
  readonly toolCalls?: readonly string[] | number;
  readonly verifiedTree?: VerifiedTreeState;
  readonly protectedPaths?: readonly string[];
}

/** Final binary gate decision emitted by `evaluatePreToolUse`. */
export type PreToolUseDecisionStatus = 'allow' | 'deny';

/** Individual rule match outcome (`deny` short-circuits; `warn` records an advisory). */
export interface PreToolUseRuleOutcome {
  readonly decision: 'deny' | 'warn';
  readonly code: string;
  readonly reason: string;
  readonly ruleId: string;
}

/** Deterministic evaluation result (`schemaVersion: '1.0'`) returned by `evaluatePreToolUse`. */
export interface PreToolUseDecision {
  readonly schemaVersion: '1.0';
  readonly ok: boolean;
  readonly decision: PreToolUseDecisionStatus;
  readonly code: string;
  readonly ruleId?: string;
  readonly reason: string;
  readonly warnings: readonly string[];
  readonly evaluatedRules: readonly string[];
}

/** Pure policy rule evaluated by the PreToolUse pipeline. */
export interface PreToolUseRule {
  readonly id: string;
  readonly description: string;
  readonly evaluate: (request: PreToolUseRequest) => PreToolUseRuleOutcome | null;
}

/** Transport protocol used by a coding harness to invoke PreToolUse hooks. */
export type PreToolUseHookProtocol = 'stdin-json' | 'opencode-plugin' | 'cli-wrapper';

/** Harness-specific adapter normalizing raw payloads, protected paths, and hook output. */
export interface PreToolUseHarnessAdapter {
  readonly descriptor: HarnessDescriptor;
  readonly hookProtocol: PreToolUseHookProtocol;
  readonly isProtectedPath: (targetPath: string) => boolean;
  readonly parsePayload: (rawPayload: unknown) => PreToolUseRequest | null;
  readonly formatDecision: (decision: PreToolUseDecision) => Readonly<Record<string, unknown>>;
}

/** Queryable registry of PreToolUse harness adapters. */
export interface PreToolUseHarnessRegistry {
  readonly list: () => readonly PreToolUseHarnessAdapter[];
  readonly get: (id: string) => PreToolUseHarnessAdapter | undefined;
  readonly has: (id: string) => boolean;
}
