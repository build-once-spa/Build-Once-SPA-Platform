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
