import { CONTENT_TYPE } from '@build-once-spa/contracts/http';
import type {
  AnthropicMessagesRequestBody,
  LlmApiStyle,
  LlmCompletionRequest,
  LlmEndpointConfig,
  LlmGatewayRequestBody,
  LlmRequestHeaders,
  LlmToolDefinition,
  OpenAiChatRequestBody,
  OpenAiResponsesRequestBody,
} from './types.ts';

/** Builds HTTP headers for `bearer`, `api-key`, or `none` authentication modes. */
export const buildLlmHeaders = (config: LlmEndpointConfig): LlmRequestHeaders => {
  const headers: {
    'content-type': typeof CONTENT_TYPE.JSON;
    authorization?: string;
    'x-api-key'?: string;
    'anthropic-version'?: string;
  } = {
    'content-type': CONTENT_TYPE.JSON,
  };

  if (config.authMode === 'bearer' && config.apiKey) {
    headers.authorization = `Bearer ${config.apiKey.trim()}`;
  } else if (config.authMode === 'api-key' && config.apiKey) {
    headers['x-api-key'] = config.apiKey.trim();
    if (config.apiStyle === 'anthropic-messages') {
      headers['anthropic-version'] = '2023-06-01';
    }
  }

  return headers;
};

const toOpenAiTool = (tool: LlmToolDefinition): NonNullable<OpenAiChatRequestBody['tools']>[number] => ({
  type: 'function',
  function: {
    name: tool.name,
    description: tool.description,
    parameters: tool.parameters,
  },
});

const toAnthropicTool = (tool: LlmToolDefinition): NonNullable<AnthropicMessagesRequestBody['tools']>[number] => ({
  name: tool.name,
  description: tool.description,
  input_schema: tool.parameters,
});

const buildOpenAiChatPayload = (
  model: string,
  req: LlmCompletionRequest,
): OpenAiChatRequestBody => {
  const messages = req.prompt !== undefined
    ? [{ role: 'user' as const, content: req.suffix !== undefined ? `${req.prompt}<FIM_SUFFIX>${req.suffix}` : req.prompt }]
    : req.messages.map((m) => ({
      role: m.role,
      content: m.content,
      ...(m.toolCallId !== undefined ? { tool_call_id: m.toolCallId } : {}),
    }));

  return {
    model,
    messages,
    ...(req.tools && req.tools.length > 0 ? { tools: req.tools.map(toOpenAiTool) } : {}),
    ...(req.parallelToolCalls !== undefined ? { parallel_tool_calls: req.parallelToolCalls } : {}),
    ...(req.responseFormat
      ? {
        response_format: req.responseFormat.type === 'json_schema' && req.responseFormat.jsonSchema
          ? {
            type: 'json_schema',
            json_schema: {
              name: req.responseFormat.schemaName ?? 'structured_output',
              strict: true,
              schema: req.responseFormat.jsonSchema,
            },
          }
          : { type: 'json_object' },
      }
      : {}),
    ...(req.maxTokens !== undefined ? { max_tokens: req.maxTokens } : {}),
    ...(req.temperature !== undefined ? { temperature: req.temperature } : {}),
  };
};

const buildOpenAiResponsesPayload = (
  model: string,
  req: LlmCompletionRequest,
): OpenAiResponsesRequestBody => ({
  model,
  input: req.prompt ?? req.messages.map((m) => ({ role: m.role, content: m.content })),
  ...(req.tools && req.tools.length > 0
    ? {
      tools: req.tools.map((t) => ({
        type: 'function' as const,
        name: t.name,
        description: t.description,
        parameters: t.parameters,
      })),
    }
    : {}),
  ...(req.parallelToolCalls !== undefined ? { parallel_tool_calls: req.parallelToolCalls } : {}),
  ...(req.maxTokens !== undefined ? { max_output_tokens: req.maxTokens } : {}),
  ...(req.temperature !== undefined ? { temperature: req.temperature } : {}),
});

const buildAnthropicPayload = (
  model: string,
  req: LlmCompletionRequest,
): AnthropicMessagesRequestBody => {
  const systemMsg = req.messages.find((m) => m.role === 'system')?.content;
  const nonSystem = req.messages.filter((m) => m.role !== 'system');
  const messages = nonSystem.length > 0
    ? nonSystem.map((m) => ({
      role: m.role === 'assistant' ? ('assistant' as const) : ('user' as const),
      content: m.content,
    }))
    : [{ role: 'user' as const, content: req.prompt ?? '' }];

  return {
    model,
    max_tokens: req.maxTokens ?? 1024,
    ...(systemMsg !== undefined ? { system: systemMsg } : {}),
    messages,
    ...(req.tools && req.tools.length > 0 ? { tools: req.tools.map(toAnthropicTool) } : {}),
    ...(req.temperature !== undefined ? { temperature: req.temperature } : {}),
  };
};

const PAYLOAD_BUILDERS: Readonly<
  Record<LlmApiStyle, (model: string, req: LlmCompletionRequest) => LlmGatewayRequestBody>
> = Object.freeze({
  'openai-chat': buildOpenAiChatPayload,
  'openai-responses': buildOpenAiResponsesPayload,
  'anthropic-messages': buildAnthropicPayload,
});

/** Builds the JSON request body for the target `apiStyle`. */
export const buildLlmRequestBody = (
  config: LlmEndpointConfig,
  model: string,
  req: LlmCompletionRequest,
): LlmGatewayRequestBody => PAYLOAD_BUILDERS[config.apiStyle](model, req);
