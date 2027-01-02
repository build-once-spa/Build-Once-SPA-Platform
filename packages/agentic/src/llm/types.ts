import type { CONTENT_TYPE } from '@build-once-spa/contracts/http';

/** Supported wire-protocol styles for self-hosted and cloud LLM gateways. */
export type LlmApiStyle = 'openai-chat' | 'openai-responses' | 'anthropic-messages';

/** Supported authentication modes for self-hosted and virtual-key gateways. */
export type LlmAuthMode = 'bearer' | 'api-key' | 'none';

/** Egress enforcement policy for resolved LLM endpoints. */
export type LlmEgressPolicy = 'local-only' | 'hybrid-fallback';

/** Role and specialized model profile slots mapped to gateway model aliases. */
export type LlmModelProfileSlot = 'planner' | 'executor' | 'mechanical' | 'fim' | 'embeddings';

/** Role-to-model alias mapping for dual-model Plan/Execute, FIM, and embeddings. */
export type LlmRoleModelAliases = Partial<Readonly<Record<LlmModelProfileSlot, string>>>;

/** Configurable endpoint and model-profile adapter settings. */
export interface LlmEndpointConfig {
  readonly baseUrl: string;
  readonly apiStyle: LlmApiStyle;
  readonly authMode: LlmAuthMode;
  readonly apiKey?: string;
  readonly roleAliases?: LlmRoleModelAliases;
  readonly egressPolicy?: LlmEgressPolicy;
  readonly timeoutMs?: number;
  readonly defaultModel?: string;
}

/** Provider-agnostic chat message role. */
export type LlmMessageRole = 'system' | 'user' | 'assistant' | 'tool';

/** JSON-Schema tool definition passed to an LLM gateway. */
export interface LlmToolDefinition {
  readonly name: string;
  readonly description: string;
  readonly parameters: Readonly<Record<string, unknown>>;
}

/** Normalized tool call extracted from a gateway response. */
export interface LlmToolCall {
  readonly id: string;
  readonly name: string;
  readonly argumentsRaw: string;
  readonly arguments?: Readonly<Record<string, unknown>>;
}

/** Normalized chat message in a completion request. */
export interface LlmChatMessage {
  readonly role: LlmMessageRole;
  readonly content: string;
  readonly toolCallId?: string;
  readonly toolCalls?: readonly LlmToolCall[];
}

/** Structured-output response format hint. */
export interface LlmResponseFormat {
  readonly type: 'json_object' | 'json_schema';
  readonly schemaName?: string;
  readonly jsonSchema?: Readonly<Record<string, unknown>>;
}

/** Provider-agnostic completion request. */
export interface LlmCompletionRequest {
  readonly slot?: LlmModelProfileSlot;
  readonly model?: string;
  readonly messages: readonly LlmChatMessage[];
  readonly tools?: readonly LlmToolDefinition[];
  readonly responseFormat?: LlmResponseFormat;
  readonly maxTokens?: number;
  readonly temperature?: number;
  readonly parallelToolCalls?: boolean;
  readonly prompt?: string;
  readonly suffix?: string;
}

/** Token usage metadata returned by an LLM gateway. */
export interface LlmUsageStats {
  readonly inputTokens: number;
  readonly outputTokens: number;
}

/** Normalized completion response returned by `createLlmAdapter`. */
export interface LlmCompletionResponse {
  readonly ok: boolean;
  readonly model: string;
  readonly content: string;
  readonly toolCalls: readonly LlmToolCall[];
  readonly usage?: LlmUsageStats;
  readonly latencyMs: number;
  readonly statusCode?: number;
  readonly error?: string;
}

/** Injectable fetch port for deterministic unit testing. */
export type LlmFetchPort = (url: string, init: RequestInit) => Promise<Response>;

/** Narrowed HTTP headers emitted for an LLM gateway request. */
export interface LlmRequestHeaders {
  readonly 'content-type': typeof CONTENT_TYPE.JSON;
  readonly authorization?: string;
  readonly 'x-api-key'?: string;
  readonly 'anthropic-version'?: string;
}

/** OpenAI Chat Completions request body. */
export interface OpenAiChatRequestBody {
  readonly model: string;
  readonly messages: readonly { readonly role: LlmMessageRole; readonly content: string; readonly tool_call_id?: string }[];
  readonly tools?: readonly { readonly type: 'function'; readonly function: { readonly name: string; readonly description: string; readonly parameters: Readonly<Record<string, unknown>> } }[];
  readonly parallel_tool_calls?: boolean;
  readonly response_format?:
  | { readonly type: 'json_object' }
  | { readonly type: 'json_schema'; readonly json_schema: { readonly name: string; readonly strict: true; readonly schema: Readonly<Record<string, unknown>> } };
  readonly max_tokens?: number;
  readonly temperature?: number;
}

/** OpenAI Responses API request body. */
export interface OpenAiResponsesRequestBody {
  readonly model: string;
  readonly input: string | readonly { readonly role: LlmMessageRole; readonly content: string }[];
  readonly tools?: readonly { readonly type: 'function'; readonly name: string; readonly description: string; readonly parameters: Readonly<Record<string, unknown>> }[];
  readonly parallel_tool_calls?: boolean;
  readonly max_output_tokens?: number;
  readonly temperature?: number;
}

/** Anthropic Messages API request body. */
export interface AnthropicMessagesRequestBody {
  readonly model: string;
  readonly max_tokens: number;
  readonly system?: string;
  readonly messages: readonly { readonly role: 'user' | 'assistant'; readonly content: string }[];
  readonly tools?: readonly { readonly name: string; readonly description: string; readonly input_schema: Readonly<Record<string, unknown>> }[];
  readonly temperature?: number;
}

/** Union of narrowed wire-protocol request bodies emitted by `buildLlmRequestBody`. */
export type LlmGatewayRequestBody = OpenAiChatRequestBody | OpenAiResponsesRequestBody | AnthropicMessagesRequestBody;
