import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildLlmHeaders, buildLlmRequestBody } from '../payloadBuilder.ts';

describe('llm payloadBuilder', () => {
  it('builds bearer, api-key, and none headers and protocol-specific request bodies', () => {
    assert.deepEqual(
      buildLlmHeaders({ baseUrl: 'http://127.0.0.1:4000', apiStyle: 'openai-chat', authMode: 'none' }),
      { 'content-type': 'application/json' },
    );
    assert.equal(
      buildLlmHeaders({ baseUrl: 'http://127.0.0.1:4000', apiStyle: 'openai-chat', authMode: 'bearer', apiKey: 'k1' })['authorization'],
      'Bearer k1',
    );
    const antHeaders = buildLlmHeaders({
      baseUrl: 'http://127.0.0.1:4000',
      apiStyle: 'anthropic-messages',
      authMode: 'api-key',
      apiKey: 'k2',
    });
    assert.equal(antHeaders['x-api-key'], 'k2');
    assert.equal(antHeaders['anthropic-version'], '2023-06-01');

    const chatBody = buildLlmRequestBody(
      { baseUrl: 'http://127.0.0.1:4000', apiStyle: 'openai-chat', authMode: 'none' },
      'qwen',
      {
        messages: [{ role: 'user', content: 'hi' }],
        responseFormat: { type: 'json_object' },
        parallelToolCalls: true,
      },
    );
    assert.equal(chatBody['model'], 'qwen');
    assert.deepEqual(chatBody['response_format'], { type: 'json_object' });
  });
});
