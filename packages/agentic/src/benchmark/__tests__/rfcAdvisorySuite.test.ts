import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createLlmAdapter } from '#agentic/llm/llmAdapter';
import { runRfcAdvisoryJsonSuite } from '../rfcAdvisorySuite.ts';

describe('benchmark rfcAdvisorySuite', () => {
  it('strips think tags and markdown fences and rejects invalid JSON', async () => {
    const validAdapter = createLlmAdapter(
      { baseUrl: 'http://127.0.0.1:4000', apiStyle: 'openai-chat', authMode: 'none' },
      {
        fetch: async () =>
          new Response(
            JSON.stringify({
              choices: [{ message: { content: '<think>ok</think>```json\n{"items":[]}\n```' } }],
            }),
            { status: 200 },
          ),
      },
    );
    const pass = await runRfcAdvisoryJsonSuite(validAdapter);
    assert.equal(pass.passed, true);

    const invalidAdapter = createLlmAdapter(
      { baseUrl: 'http://127.0.0.1:4000', apiStyle: 'openai-chat', authMode: 'none' },
      {
        fetch: async () =>
          new Response(JSON.stringify({ choices: [{ message: { content: 'not json' } }] }), { status: 200 }),
      },
    );
    const fail = await runRfcAdvisoryJsonSuite(invalidAdapter);
    assert.equal(fail.passed, false);
  });
});
