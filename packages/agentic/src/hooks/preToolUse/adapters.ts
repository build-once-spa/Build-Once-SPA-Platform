import { POLICY_VERDICT } from '#agentic/constants/policyVerdicts';
import { BUILTIN_HARNESS_DESCRIPTORS } from '#agentic/harnessConfig/adapters';
import { isProtectedHarnessSettingsPath } from '#agentic/harnessConfig/protectedBoundary';
import type { HarnessDescriptor } from '#agentic/harnessConfig/types';
import type {
  PreToolUseDecision,
  PreToolUseHarnessAdapter,
  PreToolUseHarnessRegistry,
  PreToolUseHookProtocol,
  PreToolUseRequest,
  ToolCallEvent,
} from './types.ts';

const HARNESS_HOOK_PROTOCOLS: Readonly<Record<string, PreToolUseHookProtocol>> = {
  agy: 'stdin-json',
  'gemini-cli': 'stdin-json',
  opencode: 'opencode-plugin',
  'claude-code': 'stdin-json',
  cursor: 'stdin-json',
  codex: 'cli-wrapper',
  copilot: 'stdin-json',
  agents: 'cli-wrapper',
};

const isPlainRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const readString = (record: Record<string, unknown>, keys: readonly string[]): string | undefined => {
  for (const key of keys) {
    const candidate = record[key];
    if (typeof candidate === 'string') return candidate;
  }
  return undefined;
};

const parseToolCallEvent = (record: Record<string, unknown>): ToolCallEvent | null => {
  const nestedCall = isPlainRecord(record['toolCall']) ? record['toolCall'] : record;
  const toolName = readString(nestedCall, ['toolName', 'tool_name', 'name']);
  if (!toolName || toolName.trim().length === 0) return null;

  const args = isPlainRecord(nestedCall['args'])
    ? nestedCall['args']
    : (isPlainRecord(nestedCall['tool_input']) ? nestedCall['tool_input'] : nestedCall);
  const command = readString(args, ['CommandLine', 'command', 'cmd']);
  if (command !== undefined) return { kind: 'shell', toolName: toolName.trim(), command };

  const targetPath = readString(args, ['TargetFile', 'file_path', 'path', 'targetPath']);
  if (targetPath !== undefined) return {
    kind: 'file_write',
    toolName: toolName.trim(),
    targetPath,
  };

  const targetAgent = readString(args, ['TypeName', 'subagent', 'targetAgent']);
  if (targetAgent !== undefined || /subagent|delegate/i.test(toolName)) {
    return {
      kind: 'subagent_spawn',
      toolName: toolName.trim(),
      ...(targetAgent === undefined ? {} : { targetAgent }),
    };
  }

  const action = readString(args, ['action', 'vcsAction']);
  if (action !== undefined) return { kind: 'remote_vcs', toolName: toolName.trim(), action };

  return { kind: 'other', toolName: toolName.trim(), args };
};

const parsePayloadForHarness = (descriptor: HarnessDescriptor, rawPayload: unknown): PreToolUseRequest | null => {
  let parsed: unknown = rawPayload;
  if (typeof rawPayload === 'string') {
    if (rawPayload.trim().length === 0) return null;
    try {
      parsed = JSON.parse(rawPayload);
    } catch {
      return null;
    }
  }
  if (!isPlainRecord(parsed)) return null;

  const event = parseToolCallEvent(parsed);
  if (event === null) return null;

  const assistantText = readString(parsed, [
    'assistantText',
    'assistant_text',
    'last_assistant_message',
    'message',
  ]);
  return {
    harnessId: descriptor.id,
    event,
    ...(assistantText === undefined ? {} : { assistantText }),
    protectedPaths: descriptor.protectedPaths,
  };
};

const formatDecisionForProtocol = (
  protocol: PreToolUseHookProtocol,
  decision: PreToolUseDecision,
): Readonly<Record<string, unknown>> => {
  if (decision.decision === POLICY_VERDICT.ALLOW) {
    return protocol === 'opencode-plugin' ? { allow: true, warnings: decision.warnings } : {};
  }
  return {
    decision: POLICY_VERDICT.DENY,
    code: decision.code,
    reason: decision.reason,
    ...(decision.ruleId === undefined ? {} : { ruleId: decision.ruleId }),
  };
};

/** Wraps a `HarnessDescriptor` into a `PreToolUseHarnessAdapter` preserving `isProtectedPath()`. */
export const createPreToolUseHarnessAdapter = (
  descriptor: HarnessDescriptor,
  hookProtocol: PreToolUseHookProtocol = HARNESS_HOOK_PROTOCOLS[descriptor.id] ?? 'stdin-json',
): PreToolUseHarnessAdapter => ({
  descriptor,
  hookProtocol,
  isProtectedPath: (targetPath: string) => isProtectedHarnessSettingsPath(targetPath, descriptor.protectedPaths),
  parsePayload: (rawPayload: unknown) => parsePayloadForHarness(descriptor, rawPayload),
  formatDecision: (decision: PreToolUseDecision) => formatDecisionForProtocol(hookProtocol, decision),
});

/** Creates a queryable registry of PreToolUse adapters for all configured coding harnesses. */
export const createPreToolUseHarnessRegistry = (
  descriptors: readonly HarnessDescriptor[] = BUILTIN_HARNESS_DESCRIPTORS,
): PreToolUseHarnessRegistry => {
  const entries = new Map<string, PreToolUseHarnessAdapter>();
  for (const descriptor of descriptors) {
    entries.set(descriptor.id, createPreToolUseHarnessAdapter(descriptor));
  }
  return {
    list: () => [...entries.values()],
    get: (id: string) => entries.get(id),
    has: (id: string) => entries.has(id),
  };
};

/** Default PreToolUse harness adapter registry covering all 8 `BUILTIN_HARNESS_DESCRIPTORS`. */
export const DEFAULT_PRE_TOOL_USE_REGISTRY: PreToolUseHarnessRegistry = createPreToolUseHarnessRegistry();
