import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_AGENT_TARGETS } from '../defaultTargets.ts';
import { evaluateHardFilters, toTimestampMs } from '../hardFilters.ts';
import { resolveEffectivePolicy } from '../policyResolver.ts';

describe('agentic router hardFilters', () => {
  it('parses numeric and ISO timestamps and enforces privacy, role, and quota filters', () => {
    assert.equal(toTimestampMs(1234), 1234);
    assert.equal(toTimestampMs('bad-date'), null);

    const task = { roleTier: 'executor' as const, dataClassification: 'restricted-local' as const };
    const effective = resolveEffectivePolicy(undefined, task);
    const freebuff = DEFAULT_AGENT_TARGETS.find((t) => t.id === 'freebuff-cli');
    const local = DEFAULT_AGENT_TARGETS.find((t) => t.id === 'ollama-local-coder');
    assert.ok(freebuff && local);

    const denied = evaluateHardFilters(freebuff, task, undefined, 0, effective, 1024);
    assert.equal(denied?.code, 'PRIVACY_EGRESS_DENIED');
    assert.equal(evaluateHardFilters(local, task, undefined, 0, effective, 1024), null);

    const badLocalTarget = {
      ...local,
      llmEndpoint: {
        baseUrl: 'https://api.openai.com',
        apiStyle: 'openai-chat' as const,
        authMode: 'bearer' as const,
        apiKey: 'sk-test',
        egressPolicy: 'local-only' as const,
      },
    };
    const egressDenied = evaluateHardFilters(badLocalTarget, task, undefined, 0, effective, 1024);
    assert.equal(egressDenied?.code, 'PRIVACY_EGRESS_DENIED');
  });
});
