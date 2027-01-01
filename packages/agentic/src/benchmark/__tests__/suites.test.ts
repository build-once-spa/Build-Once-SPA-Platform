import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createLlmAdapter } from '#agentic/llm/llmAdapter';
import { runParallelToolCallSuite, runToolCallingSuite } from '../suites.ts';

describe('benchmark suites', () => {
  it('evaluates single/multi-arg tool-calling and parallel tool-call dispatch', async () => {
    const adapter = createLlmAdapter(
      { baseUrl: 'http://127.0.0.1:4000', apiStyle: 'openai-chat', authMode: 'none' },
      {
        fetch: async (_url, init) => {
          const body = JSON.parse(String(init.body)) as { parallel_tool_calls?: boolean };
          const tool_calls = body.parallel_tool_calls
            ? [
                { id: '1', function: { name: 'read_file', arguments: '{"path":"a.ts"}' } },
                { id: '2', function: { name: 'search_code', arguments: '{"query":"x"}' } },
              ]
            : [{ id: '1', function: { name: 'read_file', arguments: '{"path":"a.ts","startLine":1}' } }];
          return new Response(JSON.stringify({ choices: [{ message: { content: '', tool_calls } }] }), { status: 200 });
        },
      },
    );

    const single = await runToolCallingSuite(adapter, 2);
    assert.equal(single.passed, true);
    const parallel = await runParallelToolCallSuite(adapter);
    assert.equal(parallel.passed, true);
  });
});
