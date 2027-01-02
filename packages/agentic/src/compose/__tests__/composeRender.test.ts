import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { resolveComposeConfig } from '../composeConfig.ts';
import { renderComposedMarkdown } from '../composeRender.ts';

describe('composeRender', () => {
  it('renders deterministic Markdown with verbatim blocks and resolved rule sections', () => {
    const resolved = resolveComposeConfig({ rootDir: '/tmp/compose-render' });
    const md = renderComposedMarkdown(
      resolved,
      [{
        record: {
          path: '.ai/core.md',
          bytes: 7,
          sha256: 'a'.repeat(64),
          kind: 'core',
        }, body: '# Core\n'
      }],
      [
        {
          id: 'GLOB-1',
          canonicalId: 'GLOB-1',
          source: 'registry',
          kind: 'registry-rule',
          scope: 'global',
          tier: 'MUST',
          title: 'Global rule',
          text: 'Global text',
          location: 'mod#ANCHOR',
        },
        {
          id: 'RFC-001-ALIAS',
          canonicalId: 'RFC-001-ACTIVE',
          source: 'manifest',
          kind: 'rfc-alias',
          title: 'Active Rule',
          text: 'Manifest text',
          location: 'manifest:v2.49',
        },
      ],
      {
        sources: 1,
        registryRules: 1,
        rfcActiveRules: 0,
        rfcAliases: 1,
        resolvedTotal: 2,
      },
    );

    assert.match(md, /<!-- BEGIN VERBATIM SOURCE path="\.ai\/core\.md" bytes=7 sha256=a{64} -->/);
    assert.match(md, /GLOB-1/);
    assert.match(md, /RFC-001-ALIAS -> RFC-001-ACTIVE/);
  });
});
