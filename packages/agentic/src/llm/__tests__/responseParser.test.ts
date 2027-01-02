import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseLlmResponsePayload } from '../responseParser.ts';

describe('llm responseParser', () => {
  it('parses openai-responses and handles invalid payloads safely', () => {
    assert.deepEqual(parseLlmResponsePayload('openai-chat', null), { content: '', toolCalls: [] });

    const parsed = parseLlmResponsePayload('openai-responses', {
      model: 'gpt-local',
      output: [
        { type: 'message', content: [{ text: 'hello' }] },
        {
          type: 'function_call',
          call_id: 'fc1',
          name: 'read_file',
          arguments: '{"path":"a.ts"}',
        },
      ],
    });
    assert.equal(parsed.model, 'gpt-local');
    assert.equal(parsed.content, 'hello');
    assert.equal(parsed.toolCalls[0]?.name, 'read_file');
    assert.deepEqual(parsed.toolCalls[0]?.arguments, { path: 'a.ts' });
  });
});
