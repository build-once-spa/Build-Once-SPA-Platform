import { POLICY_VERDICT } from '#agentic/constants/policyVerdicts';

/** Decision returned by `evaluateCheckpointGate` and `evaluateCheckpointGatePayload`. */
export type CheckpointGateDecision = 'allow' | 'deny';

/** Machine-readable outcome code emitted by the pre-tool checkpoint gate evaluator. */
export type CheckpointGateCode =
  | 'ZERO_TOOL_EXEMPT'
  | 'CHECKPOINT_PRESENT'
  | 'MISSING_CHECKPOINT_MARKERS'
  | 'MALFORMED_HOOK_PAYLOAD';

/** Required visible marker labels checked in strict order before tool calls. */
export type CheckpointMarkerLabel = 'Running:' | 'Why:' | 'Next:';

/** Structured input accepted by the deterministic pre-tool checkpoint gate evaluator. */
export interface CheckpointGateInput {
  readonly assistantText?: string;
  readonly toolCalls?: readonly string[] | number;
  readonly hasToolCall?: boolean;
}

/** Deterministic pre-tool checkpoint gate evaluation result (`schemaVersion: '1.0'`). */
export interface CheckpointGateResult {
  readonly schemaVersion: '1.0';
  readonly ok: boolean;
  readonly decision: CheckpointGateDecision;
  readonly code: CheckpointGateCode;
  readonly failOpen: boolean;
  readonly toolCallCount: number;
  readonly missingMarkers: readonly CheckpointMarkerLabel[];
  readonly reason: string;
}

/** Canonical ordered marker labels required for tool-using turns. */
export const CHECKPOINT_GATE_MARKERS: readonly CheckpointMarkerLabel[] = ['Running:', 'Why:', 'Next:'];

const RUNNING_RE = /(?:\*\*)?Running:(?:\*\*)?[ \t]+([^\r\n]+)/;
const WHY_RE = /(?:\*\*)?Why:(?:\*\*)?[ \t]+([^\r\n]+)/;
const NEXT_RE = /(?:\*\*)?Next:(?:\*\*)?[ \t]+([^\r\n]+)/;

const hasNonEmptyField = (match: RegExpExecArray | null): boolean => {
  if (!match) return false;
  const value = (match[1] ?? '').replace(/^(?:\*\*)?\s*/, '').trim();
  return value.length > 0 && !/^(?:\*\*)?(?:Why|Next):/i.test(value);
};

/** Validates that `assistantText` contains a non-empty, ordered `Running:` / `Why:` / `Next:` triplet. */
export const hasCheckpointMarkerTriplet = (
  assistantText: string,
): { readonly ok: boolean; readonly missingMarkers: readonly CheckpointMarkerLabel[] } => {
  const rMatch = RUNNING_RE.exec(assistantText);
  const rOk = hasNonEmptyField(rMatch);
  const rTail = rOk && rMatch ? assistantText.slice(rMatch.index + rMatch[0].indexOf('Running:') + 8) : assistantText;
  const wMatch = WHY_RE.exec(rTail);

  const wOk = hasNonEmptyField(wMatch);
  const wTail = wOk && wMatch ? rTail.slice(wMatch.index + wMatch[0].indexOf('Why:') + 4) : (rOk && rMatch ? assistantText.slice(rMatch.index + rMatch[0].length) : assistantText);
  const nMatch = NEXT_RE.exec(wTail);
  const nOk = hasNonEmptyField(nMatch);

  const missingMarkers: CheckpointMarkerLabel[] = [];
  if (!rOk) missingMarkers.push('Running:');
  if (!wOk) missingMarkers.push('Why:');
  if (!nOk) missingMarkers.push('Next:');
  return { ok: missingMarkers.length === 0, missingMarkers };
};

const resolveToolCallCount = (input: CheckpointGateInput): number => {
  if (typeof input.toolCalls === 'number') return Number.isFinite(input.toolCalls) && input.toolCalls > 0 ? Math.floor(input.toolCalls) : 0;
  if (Array.isArray(input.toolCalls)) return input.toolCalls.length;
  return input.hasToolCall === true ? 1 : 0;
};

/** Evaluates whether a tool-using turn emitted the required `Running:`/`Why:`/`Next:` checkpoint triplet. */
export const evaluateCheckpointGate = (input: CheckpointGateInput): CheckpointGateResult => {
  const toolCallCount = resolveToolCallCount(input);
  if (toolCallCount === 0) {
    return {
      schemaVersion: '1.0',
      ok: true,
      decision: POLICY_VERDICT.ALLOW,
      code: 'ZERO_TOOL_EXEMPT',
      failOpen: false,
      toolCallCount: 0,
      missingMarkers: [],
      reason: 'Zero tool calls in turn; checkpoint gate exempt.',
    };
  }

  const text = typeof input.assistantText === 'string' ? input.assistantText : '';
  const check = hasCheckpointMarkerTriplet(text);
  if (check.ok) {
    return {
      schemaVersion: '1.0',
      ok: true,
      decision: POLICY_VERDICT.ALLOW,
      code: 'CHECKPOINT_PRESENT',
      failOpen: false,
      toolCallCount,
      missingMarkers: [],
      reason: `Checkpoint triplet validated for ${toolCallCount} tool call(s).`,
    };
  }

  return {
    schemaVersion: '1.0',
    ok: false,
    decision: POLICY_VERDICT.DENY,
    code: 'MISSING_CHECKPOINT_MARKERS',
    failOpen: false,
    toolCallCount,
    missingMarkers: check.missingMarkers,
    reason: `Denied tool batch (${toolCallCount} call(s)): missing ${check.missingMarkers.join(', ')}.`,
  };
};

export { evaluateCheckpointGatePayload } from './checkpointGatePayload.ts';
