import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { renderFocusedTaskAdapter, renderToolFloorAdapterSection } from '../focusedAdapter.ts';

describe('agentic toolFloor focusedAdapter', () => {
  it('renders tool floor section and task-scoped vendor adapter with only selected modules', () => {
    const section = renderToolFloorAdapterSection('docs-only');
    assert.ok(section.includes('<!-- tool-floor: taskClass=docs-only -->'));

    const rendered = renderFocusedTaskAdapter({
      kind: 'agents-md',
      taskClass: 'docs-only',
      pin: { manifestVersion: 'v2.48', rfcs: ['RFC-001'] },
      sources: {
        core: '# Core\nRules.',
        modules: [
          { name: 'docs-and-ux-copy', description: 'Docs', body: 'Docs rules' },
          { name: 'cloud-ci-and-delivery', description: 'Cloud', body: 'Cloud rules' },
        ],
        environment: [{ text: 'Node 24', verifiedAt: '2026-12-01' }],
      },
    });
    assert.deepEqual(rendered.profile.selectedModules, ['docs-and-ux-copy']);
    assert.ok(rendered.content.includes('docs-and-ux-copy'));
    assert.ok(rendered.content.includes('<!-- tool-floor: taskClass=docs-only -->'));
    assert.ok(!rendered.content.includes('cloud-ci-and-delivery'));
  });
});
