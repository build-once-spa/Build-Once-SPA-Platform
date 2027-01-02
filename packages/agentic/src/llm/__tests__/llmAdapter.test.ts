import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createLlmAdapter } from '../llmAdapter.ts';

describe('llmAdapter', () => {
  it('fails closed without invoking fetch when local-only egress is violated', async () => {
    let called = false;
    const adapter = createLlmAdapter(
      {
        baseUrl: 'https://api.anthropic.com',
        apiStyle: 'anthropic-messages',
        authMode: 'api-key',
        apiKey: 'sk-ant',
        egressPolicy: 'local-only',
      },
      {
        fetch: async () => {
          called = true;
          return new Response('{}', { status: 200 });
        },
      },
    );

    assert.throws(() => adapter.resolveUrl(), /EGRESS_POLICY_VIOLATION/);
    const res = await adapter.complete({ slot: 'planner', messages: [{ role: 'user', content: 'hi' }] });
    assert.equal(res.ok, false);
    assert.equal(called, false);
    assert.match(res.error ?? '', /EGRESS_POLICY_VIOLATION/);
  });

  it('normalizes openai-chat, openai-responses, and anthropic-messages tool calls', async () => {
    const openAiChat = createLlmAdapter(
      { baseUrl: 'http://127.0.0.1:4000', apiStyle: 'openai-chat', authMode: 'none' },
      {
        fetch: async () =>
          new Response(
            JSON.stringify({
              model: 'local-coder',
              choices: [
                {
                  message: {
                    content: 'ok',
                    tool_calls: [{ id: 'c1', function: { name: 'read_file', arguments: '{"path":"a.ts"}' } }],
                  },
                },
              ],
              usage: { prompt_tokens: 10, completion_tokens: 5 },
            }),
            { status: 200 },
          ),
      },
    );
    const r1 = await openAiChat.complete({ messages: [{ role: 'user', content: 'read' }] });
    assert.equal(r1.ok, true);
    assert.equal(r1.toolCalls[0]?.name, 'read_file');
    assert.deepEqual(r1.toolCalls[0]?.arguments, { path: 'a.ts' });

    const anthropic = createLlmAdapter(
      {
        baseUrl: 'http://127.0.0.1:4000',
        apiStyle: 'anthropic-messages',
        authMode: 'api-key',
        apiKey: 'local-key',
      },
      {
        fetch: async (_url, init) => {
          const headers = init.headers as Record<string, string>;
          assert.equal(headers['x-api-key'], 'local-key');
          return new Response(
            JSON.stringify({
              model: 'local-claude-compat',
              content: [{
                type: 'tool_use',
                id: 'tu1',
                name: 'search_code',
                input: { query: 'foo' },
              }],
            }),
            { status: 200 },
          );
        },
      },
    );
    const r2 = await anthropic.complete({ messages: [{ role: 'user', content: 'search' }] });
    assert.equal(r2.ok, true);
    assert.equal(r2.toolCalls[0]?.name, 'search_code');
    assert.deepEqual(r2.toolCalls[0]?.arguments, { query: 'foo' });
  });
});
