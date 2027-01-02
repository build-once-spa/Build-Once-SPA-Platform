import { HTTP_METHOD } from '@build-once-spa/contracts/http';
import { buildEndpointUrl, resolveModelForSlot, validateLlmEndpoint } from './endpointValidator.ts';
import { buildLlmHeaders, buildLlmRequestBody } from './payloadBuilder.ts';
import { parseLlmResponsePayload } from './responseParser.ts';
import type {
  LlmCompletionRequest,
  LlmCompletionResponse,
  LlmEndpointConfig,
  LlmFetchPort,
} from './types.ts';

const DEFAULT_TIMEOUT_MS = 30_000;

/** Provider-agnostic adapter handle for OpenAI-compatible and Anthropic-compatible gateways. */
export interface LlmAdapter {
  readonly config: LlmEndpointConfig;
  readonly resolveUrl: () => string;
  readonly complete: (request: LlmCompletionRequest) => Promise<LlmCompletionResponse>;
}

/**
 * Creates a provider-agnostic LLM adapter with fail-closed `local-only` egress
 * enforcement, role-to-model alias resolution, and configurable auth/timeouts.
 */
export const createLlmAdapter = (
  config: LlmEndpointConfig,
  deps: { readonly fetch?: LlmFetchPort; readonly now?: () => number } = {},
): LlmAdapter => {
  const fetchImpl: LlmFetchPort = deps.fetch ?? ((url, init) => globalThis.fetch(url, init));
  const nowImpl = deps.now ?? (() => Date.now());

  const resolveUrl = (): string => {
    const check = validateLlmEndpoint(config);
    if (!check.ok) {
      throw new Error(`${check.code}: ${check.message}`);
    }
    return buildEndpointUrl(config.baseUrl, config.apiStyle);
  };

  const complete = async (request: LlmCompletionRequest): Promise<LlmCompletionResponse> => {
    const startedAt = nowImpl();
    const model = resolveModelForSlot(config, request.slot, request.model);
    const validation = validateLlmEndpoint(config);

    if (!validation.ok) {
      return {
        ok: false,
        model,
        content: '',
        toolCalls: [],
        latencyMs: Math.max(0, nowImpl() - startedAt),
        error: `${validation.code}: ${validation.message}`,
      };
    }

    const url = buildEndpointUrl(config.baseUrl, config.apiStyle);
    const timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const headers: Record<string, string> = {};
      for (const [key, value] of Object.entries(buildLlmHeaders(config))) {
        if (typeof value === 'string') headers[key] = value;
      }
      const response = await fetchImpl(url, {
        method: HTTP_METHOD.POST,
        headers,
        body: JSON.stringify(buildLlmRequestBody(config, model, request)),
        signal: controller.signal,
      });

      const latencyMs = Math.max(0, nowImpl() - startedAt);
      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        return {
          ok: false,
          model,
          content: '',
          toolCalls: [],
          latencyMs,
          statusCode: response.status,
          error: `HTTP ${response.status}${errText ? `: ${errText.slice(0, 200)}` : ''}`,
        };
      }

      const rawJson: unknown = await response.json();
      const parsed = parseLlmResponsePayload(config.apiStyle, rawJson);
      return {
        ok: true,
        model: parsed.model ?? model,
        content: parsed.content,
        toolCalls: parsed.toolCalls,
        ...(parsed.usage ? { usage: parsed.usage } : {}),
        latencyMs,
        statusCode: response.status,
      };
    } catch (err: unknown) {
      const latencyMs = Math.max(0, nowImpl() - startedAt);
      const message = err instanceof Error ? err.message : String(err);
      return {
        ok: false,
        model,
        content: '',
        toolCalls: [],
        latencyMs,
        error: message,
      };
    } finally {
      clearTimeout(timer);
    }
  };

  return { config, resolveUrl, complete };
};
