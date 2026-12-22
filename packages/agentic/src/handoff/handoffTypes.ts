import type { AgenticTaskClass } from '../profiles/index.ts';
import type { AgentRoleTier, AgentTargetSpec, DataClassification } from '../router/index.ts';

/** Canonical multi-tool aliases accepted by `build-once-agentic handoff --to <tool>`. */
export const HANDOFF_TOOL_ALIASES = [
  'agy',
  'claude-code',
  'codex',
  'gemini-cli',
  'cursor',
  'copilot',
  'freebuff',
  'opencode',
  'aider',
] as const;

/** Union of supported destination coding harness aliases. */
export type HandoffToolAlias = (typeof HANDOFF_TOOL_ALIASES)[number];

/** Descriptor linking a destination coding tool alias to its router target and adapter file. */
export interface HandoffToolDescriptor {
  readonly alias: HandoffToolAlias;
  readonly targetId: string;
  readonly displayName: string;
  readonly adapterFile: string;
  readonly launchHint: string;
}

/** Input parameters for generating a cross-tool handoff packet (`RFC-006 §2.4`). */
export interface MultiToolHandoffInput {
  readonly to: HandoffToolAlias;
  readonly modelId?: string;
  readonly taskClass: AgenticTaskClass;
  readonly roleTier: AgentRoleTier;
  readonly dataClassification: DataClassification;
  readonly selectedModules: readonly string[];
  readonly handoffLedgerPath: string;
  readonly ledgerMarkdown: string;
}

/** Result returned when privacy egress blocks a handoff (`403 PRIVACY_EGRESS_BLOCKED`). */
export interface BlockedHandoffResult {
  readonly ok: false;
  readonly statusCode: 403;
  readonly errorCode: 'PRIVACY_EGRESS_BLOCKED';
  readonly message: string;
  readonly target: AgentTargetSpec;
  readonly recommendedFailover: AgentTargetSpec | null;
}

/** Generated cross-tool handoff packet including deterministic Turn-1 `CONTEXT_ECHO` digest. */
export interface GeneratedHandoffResult {
  readonly ok: true;
  readonly statusCode: 200;
  readonly tool: HandoffToolDescriptor;
  readonly target: AgentTargetSpec;
  readonly modelId: string | null;
  readonly taskClass: AgenticTaskClass;
  readonly dataClassification: DataClassification;
  readonly selectedModules: readonly string[];
  readonly allowedCapabilities: readonly string[];
  readonly deniedCapabilities: readonly string[];
  readonly contextEchoDigest: string;
  readonly handoffLedgerPath: string;
  readonly resumePrompt: string;
}

/** Union result of `buildMultiToolHandoff`. */
export type MultiToolHandoffResult = GeneratedHandoffResult | BlockedHandoffResult;

/** Verification result returned by `verifyContextEcho`. */
export interface ContextEchoVerification {
  readonly ok: boolean;
  readonly expectedDigest: string;
  readonly foundDigest: string | null;
  readonly message: string;
}
