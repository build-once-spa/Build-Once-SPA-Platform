import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { ContextSources, McpToolDescriptor } from '#agentic/index';
import { buildScopedContextAndToolManifest, scopeContextSourcesForProfile } from '../profileScoping.ts';

const SAMPLE_SOURCES: ContextSources = {
  core: '# Core\n\nMinimal L0.',
  modules: [
    { name: 'code-and-ts-style', description: 'TS style', body: 'a'.repeat(400) },
    { name: 'cloud-ci-and-delivery', description: 'Cloud CI', body: 'b'.repeat(400) },
    { name: 'docs-and-ux-copy', description: 'Docs', body: 'c'.repeat(400) },
  ],
  environment: [{ text: 'Node 22.18.0', verifiedAt: '2026-12-01' }],
};

const SAMPLE_TOOLS: readonly McpToolDescriptor[] = [
  { name: 'read_file', capability: 'file-read', mutating: false },
  { name: 'write_file', capability: 'source-write', mutating: true },
  {
    name: 'merge_pr',
    capability: 'zone-1-canonical-mutation',
    mutating: true,
    zone1Canonical: true,
  },
];

describe('profileScoping', () => {
  it('filters modules and environment facts according to the task profile', () => {
    const scoped = scopeContextSourcesForProfile(SAMPLE_SOURCES, 'docs-only', 100);
    assert.equal(scoped.scopedSources.environment.length, 0);
    assert.ok(scoped.scopedSources.modules.some((m) => m.name === 'docs-and-ux-copy'));
    assert.equal(scoped.scopedSources.modules.some((m) => m.name === 'cloud-ci-and-delivery'), false);
  });

  it('builds a scoped L0 + MCP toolFloor manifest blocking mutating/Zone 1 tools in read-only-audit', () => {
    const manifest = buildScopedContextAndToolManifest({
      taskClass: 'read-only-audit',
      sources: SAMPLE_SOURCES,
      pin: { manifestVersion: 'v2.61', rfcs: ['RFC-001'] },
      tools: SAMPLE_TOOLS,
    });

    assert.equal(manifest.taskClass, 'read-only-audit');
    assert.ok(manifest.scopedL0Bytes > 0);
    assert.deepEqual(manifest.toolFloor.exposedTools.map((t) => t.name), ['read_file']);
    assert.equal(manifest.toolFloor.blockedTools.length, 2);
  });
});
