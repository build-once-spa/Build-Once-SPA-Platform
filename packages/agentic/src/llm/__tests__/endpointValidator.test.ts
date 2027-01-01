import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildEndpointUrl,
  isLocalHostname,
  resolveModelForSlot,
  validateLlmEndpoint,
} from '../endpointValidator.ts';
import { isLlmApiStyle, isLlmAuthMode } from '../constants.ts';
import { isLlmEgressPolicy, isLlmModelProfileSlot } from '../policyConstants.ts';

describe('llm endpointValidator & guards', () => {
  it('validates frozen enum type guards', () => {
    assert.equal(isLlmApiStyle('openai-chat'), true);
    assert.equal(isLlmApiStyle('unknown'), false);
    assert.equal(isLlmAuthMode('none'), true);
    assert.equal(isLlmAuthMode('oauth'), false);
    assert.equal(isLlmEgressPolicy('local-only'), true);
    assert.equal(isLlmEgressPolicy('open'), false);
    assert.equal(isLlmModelProfileSlot('fim'), true);
    assert.equal(isLlmModelProfileSlot('embeddings'), true);
    assert.equal(isLlmModelProfileSlot('other'), false);
  });

  it('enforces fail-closed local-only egress policy and allows local/mesh hosts', () => {
    assert.equal(isLocalHostname('localhost'), true);
    assert.equal(isLocalHostname('127.0.0.1'), true);
    assert.equal(isLocalHostname('192.168.1.40'), true);
    assert.equal(isLocalHostname('100.80.12.5'), true);
    assert.equal(isLocalHostname('llm-gateway.local'), true);
    assert.equal(isLocalHostname('api.openai.com'), false);

    const blocked = validateLlmEndpoint({
      baseUrl: 'https://api.openai.com',
      apiStyle: 'openai-chat',
      authMode: 'bearer',
      apiKey: 'sk-test',
      egressPolicy: 'local-only',
    });
    assert.equal(blocked.ok, false);
    if (!blocked.ok) assert.equal(blocked.code, 'EGRESS_POLICY_VIOLATION');

    const hybrid = validateLlmEndpoint({
      baseUrl: 'https://api.openai.com',
      apiStyle: 'openai-chat',
      authMode: 'bearer',
      apiKey: 'sk-test',
      egressPolicy: 'hybrid-fallback',
    });
    assert.equal(hybrid.ok, true);

    const missingKey = validateLlmEndpoint({
      baseUrl: 'http://127.0.0.1:4000',
      apiStyle: 'openai-chat',
      authMode: 'bearer',
    });
    assert.equal(missingKey.ok, false);
    if (!missingKey.ok) assert.equal(missingKey.code, 'MISSING_AUTH_KEY');
  });

  it('resolves role-to-model aliases and endpoint URLs', () => {
    const cfg = {
      baseUrl: 'http://127.0.0.1:4000/',
      apiStyle: 'anthropic-messages' as const,
      authMode: 'none' as const,
      defaultModel: 'qwen-default',
      roleAliases: { planner: 'qwen-planner', fim: 'qwen-fim' },
    };
    assert.equal(resolveModelForSlot(cfg, 'planner'), 'qwen-planner');
    assert.equal(resolveModelForSlot(cfg, 'fim'), 'qwen-fim');
    assert.equal(resolveModelForSlot(cfg, 'executor'), 'qwen-default');
    assert.equal(resolveModelForSlot(cfg, 'planner', 'override-m'), 'override-m');
    assert.equal(buildEndpointUrl('http://127.0.0.1:4000/', 'openai-chat'), 'http://127.0.0.1:4000/v1/chat/completions');
    assert.equal(buildEndpointUrl('http://127.0.0.1:4000/v1', 'openai-responses'), 'http://127.0.0.1:4000/v1/responses');
    assert.equal(buildEndpointUrl('http://127.0.0.1:4000', 'anthropic-messages'), 'http://127.0.0.1:4000/v1/messages');
  });
});
