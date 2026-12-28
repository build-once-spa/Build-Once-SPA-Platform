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

const isPlainRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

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
    return { schemaVersion: '1.0', ok: true, decision: 'allow', code: 'ZERO_TOOL_EXEMPT', failOpen: false, toolCallCount: 0, missingMarkers: [], reason: 'Zero tool calls in turn; checkpoint gate exempt.' };
  }

  const text = typeof input.assistantText === 'string' ? input.assistantText : '';
  const check = hasCheckpointMarkerTriplet(text);
  if (check.ok) {
    return { schemaVersion: '1.0', ok: true, decision: 'allow', code: 'CHECKPOINT_PRESENT', failOpen: false, toolCallCount, missingMarkers: [], reason: `Checkpoint triplet validated for ${toolCallCount} tool call(s).` };
  }

  return { schemaVersion: '1.0', ok: false, decision: 'deny', code: 'MISSING_CHECKPOINT_MARKERS', failOpen: false, toolCallCount, missingMarkers: check.missingMarkers, reason: `Denied tool batch (${toolCallCount} call(s)): missing ${check.missingMarkers.join(', ')}.` };
};

const failOpenMalformed = (detail: string): CheckpointGateResult => ({
  schemaVersion: '1.0', ok: true, decision: 'allow', code: 'MALFORMED_HOOK_PAYLOAD', failOpen: true, toolCallCount: 0, missingMarkers: [], reason: `Malformed hook payload; failing open (${detail}).`,
});

const parseHookObject = (raw: Record<string, unknown>): CheckpointGateInput | null => {
  const textRaw = raw['assistantText'] ?? raw['assistant_text'] ?? raw['last_assistant_message'] ?? raw['message'];
  if (textRaw !== undefined && typeof textRaw !== 'string') return null;

  const callsRaw = raw['toolCalls'] ?? raw['tool_calls'];
  const toolNameRaw = raw['toolName'] ?? raw['tool_name'];
  const hasToolRaw = raw['hasToolCall'] ?? raw['has_tool_call'];

  if (callsRaw !== undefined) {
    if (typeof callsRaw === 'number' && Number.isFinite(callsRaw) && callsRaw >= 0) {
      return { ...(textRaw === undefined ? {} : { assistantText: textRaw }), toolCalls: callsRaw };
    }
    if (Array.isArray(callsRaw) && callsRaw.every((item) => typeof item === 'string')) {
      return { ...(textRaw === undefined ? {} : { assistantText: textRaw }), toolCalls: callsRaw };
    }
    return null;
  }

  if (typeof toolNameRaw === 'string' && toolNameRaw.trim().length > 0) {
    return { ...(textRaw === undefined ? {} : { assistantText: textRaw }), toolCalls: [toolNameRaw.trim()] };
  }
  if (typeof hasToolRaw === 'boolean') {
    return { ...(textRaw === undefined ? {} : { assistantText: textRaw }), hasToolCall: hasToolRaw };
  }
  return null;
};

/** Parses a raw JSON or object hook payload; fails open ONLY on malformed payloads, never on missing markers. */
export const evaluateCheckpointGatePayload = (rawPayload: unknown): CheckpointGateResult => {
  let parsed: unknown = rawPayload;
  if (typeof rawPayload === 'string') {
    if (rawPayload.trim().length === 0) return failOpenMalformed('empty string');
    try { parsed = JSON.parse(rawPayload); } catch { return failOpenMalformed('invalid JSON'); }
  }

  if (!isPlainRecord(parsed)) return failOpenMalformed('payload is not a JSON object');
  const input = parseHookObject(parsed);
  return input === null ? failOpenMalformed('unrecognized or invalid hook payload fields') : evaluateCheckpointGate(input);
};
