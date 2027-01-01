import type { LlmAdapter } from '../llm/llmAdapter.ts';
import type { SuiteMetricResult } from './types.ts';

const stripReasoningAndFences = (raw: string): string => {
  const withoutThink = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const fenceMatch = /```(?:json)?\s*([\s\S]*?)```/i.exec(withoutThink);
  return fenceMatch?.[1] ? fenceMatch[1].trim() : withoutThink;
};

/** Evaluates `rfc-score` structured JSON advisory validity on a TypeScript fixture. */
export const runRfcAdvisoryJsonSuite = async (adapter: LlmAdapter): Promise<SuiteMetricResult> => {
  const tsFixture = [
    'export function processItems(items: any[]) {',
    '  return items.map((x) => x!.value);',
    '}',
  ].join('\n');

  const res = await adapter.complete({
    slot: 'mechanical',
    messages: [
      {
        role: 'system',
        content: 'Return strictly JSON: {"items":[{"ruleId":"string","severity":"warn|error","message":"string"}]}.',
      },
      { role: 'user', content: `Audit this TypeScript snippet for RFC-001 hygiene:\n${tsFixture}` },
    ],
    responseFormat: { type: 'json_object' },
    temperature: 0,
  });

  let validJson = false;
  let detail = res.error ?? '';
  if (res.ok) {
    try {
      const cleaned = stripReasoningAndFences(res.content);
      const parsed: unknown = JSON.parse(cleaned);
      const parsedMap = typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
        ? new Map(Object.entries(parsed))
        : null;
      if (parsedMap && Array.isArray(parsedMap.get('items'))) {
        validJson = true;
      } else {
        detail = 'JSON payload missing "items" array.';
      }
    } catch (err: unknown) {
      detail = `Invalid JSON: ${err instanceof Error ? err.message : String(err)}`;
    }
  }

  return {
    suite: 'rfc-advisory-json',
    passed: validJson,
    scorePct: validJson ? 100 : 0,
    targetLabel: '100% valid advisory JSON',
    samples: 1,
    passedSamples: validJson ? 1 : 0,
    p50LatencyMs: Math.round(res.latencyMs),
    p95LatencyMs: Math.round(res.latencyMs),
    details: validJson ? [] : [detail],
  };
};
