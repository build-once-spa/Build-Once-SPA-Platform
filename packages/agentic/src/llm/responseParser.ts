import type { LlmApiStyle, LlmToolCall, LlmUsageStats } from './types.ts';

/** Normalized parsed payload extracted from a gateway HTTP JSON body. */
export interface ParsedLlmPayload {
  readonly model?: string;
  readonly content: string;
  readonly toolCalls: readonly LlmToolCall[];
  readonly usage?: LlmUsageStats;
}

const toMap = (val: unknown): ReadonlyMap<string, unknown> | null =>
  typeof val === 'object' && val !== null && !Array.isArray(val) ? new Map(Object.entries(val)) : null;

const tryParseJson = (raw: string): Record<string, unknown> | undefined => {
  try {
    const map = toMap(JSON.parse(raw));
    return map ? Object.fromEntries(map.entries()) : undefined;
  } catch {
    return undefined;
  }
};

const toUsage = (map: ReadonlyMap<string, unknown> | null, inKey: string, outKey: string): LlmUsageStats | undefined => {
  const inputTokens = map?.get(inKey);
  const outputTokens = map?.get(outKey);
  return typeof inputTokens === 'number' && typeof outputTokens === 'number'
    ? { inputTokens, outputTokens }
    : undefined;
};

const buildToolCall = (id: unknown, name: string, rawInput: unknown, fallbackId: string): LlmToolCall => {
  const rawArgs = typeof rawInput === 'string' ? rawInput : JSON.stringify(rawInput ?? {});
  const args = tryParseJson(rawArgs);
  return {
    id: typeof id === 'string' ? id : fallbackId,
    name,
    argumentsRaw: rawArgs,
    ...(args ? { arguments: args } : {}),
  };
};

const parseOpenAiChatPayload = (root: ReadonlyMap<string, unknown>): ParsedLlmPayload => {
  const choices = root.get('choices');
  const firstChoice = Array.isArray(choices) ? toMap(choices[0]) : null;
  const message = toMap(firstChoice?.get('message'));
  const msgContent = message?.get('content');
  const rawCalls = message?.get('tool_calls');
  const toolCalls: LlmToolCall[] = [];

  if (Array.isArray(rawCalls)) {
    for (let i = 0; i < rawCalls.length; i += 1) {
      const call = toMap(rawCalls[i]);
      const fn = toMap(call?.get('function'));
      const name = fn?.get('name');
      if (typeof name === 'string' && name) {
        toolCalls.push(buildToolCall(call?.get('id'), name, fn?.get('arguments'), `call_${i}`));
      }
    }
  }

  const model = root.get('model');
  const usage = toUsage(toMap(root.get('usage')), 'prompt_tokens', 'completion_tokens');
  return {
    ...(typeof model === 'string' ? { model } : {}),
    content: typeof msgContent === 'string' ? msgContent : '',
    toolCalls,
    ...(usage ? { usage } : {}),
  };
};

const parseOpenAiResponsesPayload = (root: ReadonlyMap<string, unknown>): ParsedLlmPayload => {
  const output = root.get('output');
  const textParts: string[] = [];
  const toolCalls: LlmToolCall[] = [];

  if (Array.isArray(output)) {
    for (let i = 0; i < output.length; i += 1) {
      const item = toMap(output[i]);
      const itemType = item?.get('type');
      const itemName = item?.get('name');

      if (itemType === 'function_call' && typeof itemName === 'string') {
        toolCalls.push(buildToolCall(item?.get('call_id'), itemName, item?.get('arguments'), `call_${i}`));
      } else if (itemType === 'message' && Array.isArray(item?.get('content'))) {
        const blocks = item.get('content');
        if (Array.isArray(blocks)) {
          for (const block of blocks) {
            const text = toMap(block)?.get('text');
            if (typeof text === 'string') textParts.push(text);
          }
        }
      }
    }
  }

  const outputText = root.get('output_text');
  const model = root.get('model');
  return {
    ...(typeof model === 'string' ? { model } : {}),
    content: textParts.length > 0 ? textParts.join('\n') : (typeof outputText === 'string' ? outputText : ''),
    toolCalls,
  };
};

const parseAnthropicPayload = (root: ReadonlyMap<string, unknown>): ParsedLlmPayload => {
  const blocks = root.get('content');
  const textParts: string[] = [];
  const toolCalls: LlmToolCall[] = [];

  if (Array.isArray(blocks)) {
    for (let i = 0; i < blocks.length; i += 1) {
      const block = toMap(blocks[i]);
      const blockType = block?.get('type');
      const blockText = block?.get('text');
      const blockName = block?.get('name');

      if (blockType === 'text' && typeof blockText === 'string') {
        textParts.push(blockText);
      } else if (blockType === 'tool_use' && typeof blockName === 'string') {
        toolCalls.push(buildToolCall(block?.get('id'), blockName, block?.get('input'), `toolu_${i}`));
      }
    }
  }

  const model = root.get('model');
  const usage = toUsage(toMap(root.get('usage')), 'input_tokens', 'output_tokens');
  return {
    ...(typeof model === 'string' ? { model } : {}),
    content: textParts.join('\n'),
    toolCalls,
    ...(usage ? { usage } : {}),
  };
};

const PAYLOAD_PARSERS: Readonly<Record<LlmApiStyle, (root: ReadonlyMap<string, unknown>) => ParsedLlmPayload>> = Object.freeze({
  'openai-chat': parseOpenAiChatPayload,
  'openai-responses': parseOpenAiResponsesPayload,
  'anthropic-messages': parseAnthropicPayload,
});

/** Parses raw gateway JSON according to `apiStyle`. */
export const parseLlmResponsePayload = (apiStyle: LlmApiStyle, raw: unknown): ParsedLlmPayload => {
  const root = toMap(raw);
  if (!root) return { content: '', toolCalls: [] };
  return PAYLOAD_PARSERS[apiStyle](root);
};
