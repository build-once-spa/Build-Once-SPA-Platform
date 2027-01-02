import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { runParityBenchmark } from '../parityRunner.ts';
import { formatParityScorecardMarkdown } from '../scorecardFormatter.ts';

describe('benchmark parityRunner', () => {
  it('runs all 5 parity suites against a mock local OpenAI-compatible gateway', async () => {
    let tick = 1000;
    const scorecard = await runParityBenchmark({
      endpoint: {
        baseUrl: 'http://127.0.0.1:4000',
        apiStyle: 'openai-chat',
        authMode: 'none',
        egressPolicy: 'local-only',
        roleAliases: {
          planner: 'p-model',
          executor: 'e-model',
          fim: 'fim-model',
          mechanical: 'm-model',
        },
      },
      contextTokens: 256,
      fimSamples: 2,
      toolCallSamples: 2,
      now: () => {
        tick += 5;
        return tick;
      },
      fetch: async (_url, init) => {
        const body = JSON.parse(String(init.body)) as {
          model?: string;
          parallel_tool_calls?: boolean;
          response_format?: { type?: string };
          messages?: Array<{ content?: string }>;
        };
        if (body.parallel_tool_calls) {
          return new Response(
            JSON.stringify({
              choices: [
                {
                  message: {
                    content: '',
                    tool_calls: [
                      { id: '1', function: { name: 'read_file', arguments: '{"path":"src/index.ts"}' } },
                      { id: '2', function: { name: 'search_code', arguments: '{"query":"resolveAgentTarget"}' } },
                    ],
                  },
                },
              ],
            }),
            { status: 200 },
          );
        }
        if (body.response_format?.type === 'json_object') {
          return new Response(
            JSON.stringify({
              choices: [
                {
                  message: {
                    content: '<think>reasoning</think>\n```json\n{"items":[{"ruleId":"RFC-001","severity":"error","message":"no any"}]}\n```',
                  },
                },
              ],
            }),
            { status: 200 },
          );
        }
        if (body.model === 'fim-model') {
          return new Response(JSON.stringify({ choices: [{ message: { content: 'a + b' } }] }), { status: 200 });
        }
        if (body.model === 'p-model') {
          return new Response(
            JSON.stringify({ choices: [{ message: { content: 'NEEDLE-CANARY-606-ALPHA' } }] }),
            { status: 200 },
          );
        }
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: '',
                  tool_calls: [{ id: '1', function: { name: 'read_file', arguments: '{"path":"src/index.ts","startLine":1}' } }],
                },
              },
            ],
          }),
          { status: 200 },
        );
      },
    });

    assert.equal(scorecard.overallPassed, true);
    assert.equal(scorecard.suites.length, 5);
    const md = formatParityScorecardMarkdown(scorecard);
    assert.match(md, /LLM Parity Benchmark Scorecard/);
    assert.match(md, /\| `tool-calling` \| PASS \|/);
  });

  it('rejects non-local baseUrl under local-only egressPolicy', async () => {
    await assert.rejects(
      () =>
        runParityBenchmark({
          endpoint: {
            baseUrl: 'https://api.openai.com',
            apiStyle: 'openai-chat',
            authMode: 'bearer',
            apiKey: 'sk-test',
            egressPolicy: 'local-only',
          },
        }),
      /EGRESS_POLICY_VIOLATION/,
    );
  });
});
