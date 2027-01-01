import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createLlmAdapter } from '#agentic/llm/llmAdapter';
import { percentile, runContextSurvivalSuite, runFimLatencySuite } from '../contextAndFimSuites.ts';

describe('benchmark contextAndFimSuites', () => {
  it('computes percentiles and evaluates context survival and FIM latency', async () => {
    assert.equal(percentile([10, 20, 30, 40], 50), 20);
    assert.equal(percentile([], 95), 0);

    let tick = 0;
    const adapter = createLlmAdapter(
      { baseUrl: 'http://127.0.0.1:4000', apiStyle: 'openai-chat', authMode: 'none' },
      {
        now: () => {
          tick += 10;
          return tick;
        },
        fetch: async (_url, init) => {
          const body = JSON.parse(String(init.body)) as { messages?: Array<{ content?: string }> };
          const isContext = (body.messages?.length ?? 0) > 1;
          return new Response(
            JSON.stringify({
              choices: [{ message: { content: isContext ? 'NEEDLE-CANARY-606-ALPHA' : 'a + b' } }],
            }),
            { status: 200 },
          );
        },
      },
    );

    const ctxRes = await runContextSurvivalSuite(adapter, 128);
    assert.equal(ctxRes.passed, true);

    const fimRes = await runFimLatencySuite(adapter, 2);
    assert.equal(fimRes.passed, true);
    assert.equal(fimRes.p95LatencyMs < 300, true);
  });
});
