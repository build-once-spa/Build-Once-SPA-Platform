import { POLICY_VERDICT } from '#agentic/constants/policyVerdicts';
import {
  evaluateCheckpointGate,
  type CheckpointGateInput,
  type CheckpointGateResult,
} from './checkpointGate.ts';

const isPlainRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const failOpenMalformed = (detail: string): CheckpointGateResult => ({
  schemaVersion: '1.0',
  ok: true,
  decision: POLICY_VERDICT.ALLOW,
  code: 'MALFORMED_HOOK_PAYLOAD',
  failOpen: true,
  toolCallCount: 0,
  missingMarkers: [],
  reason: `Malformed hook payload; failing open (${detail}).`,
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
    try {
      parsed = JSON.parse(rawPayload);
    } catch {
      return failOpenMalformed('invalid JSON');
    }
  }

  if (!isPlainRecord(parsed)) return failOpenMalformed('payload is not a JSON object');
  const input = parseHookObject(parsed);
  return input === null
    ? failOpenMalformed('unrecognized or invalid hook payload fields')
    : evaluateCheckpointGate(input);
};
