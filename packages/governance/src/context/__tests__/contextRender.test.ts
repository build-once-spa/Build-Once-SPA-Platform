import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_AI_CONTEXT_CONFIG } from '#config/defaults/governanceDefaults.ts';
import {
  GENERATED_HEADER,
  PIN_COMMENT,
  renderContextBody,
  renderForKind,
  renderTargets,
} from '../contextRender.ts';

describe('contextRender', () => {
  it('renders deterministic L0 body, module index, cursor frontmatter, and target wrappers', () => {
    const sources = {
      core: '# Core\nRules.\n',
      modules: [{ name: 'style', description: 'Code style', body: 'details' }],
      environment: [{ text: 'node 24', verifiedAt: '2026-12-20' }],
    };
    const pin = { manifestVersion: 'v2.48', rfcs: ['RFC-001'] };
    const body = renderContextBody(sources, pin);
    assert.match(body, /`style` — Code style/);
    assert.match(body, /`environment` — Verified environment facts/);
    assert.equal(PIN_COMMENT.exec(body)?.[1], 'v2.48');

    const cursor = renderForKind('cursor-rules', body);
    assert.ok(cursor.startsWith('---\n'));
    assert.ok(cursor.includes(GENERATED_HEADER));

    const targets = renderTargets('/repo', DEFAULT_AI_CONTEXT_CONFIG, sources, pin);
    assert.equal(targets[0]?.repoScoped, true);
    assert.equal(targets[0]?.configuredPath, 'AGENTS.md');
  });
});
