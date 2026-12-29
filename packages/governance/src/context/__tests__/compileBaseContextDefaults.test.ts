import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CANONICAL_BASE_MODULES,
  renderCompiledModuleMarkdown,
  resolveBaseModuleForRule,
  resolveCuesForRule,
} from '../compileBaseContextDefaults.ts';

describe('compileBaseContextDefaults', () => {
  it('resolves canonical modules and supports valid overrides', () => {
    assert.equal(resolveBaseModuleForRule('RFC-001'), 'engineering-contracts');
    assert.equal(resolveBaseModuleForRule('RFC-003'), 'security-privacy-hygiene');
    assert.equal(resolveBaseModuleForRule('RFC-001', 'docs-tooling'), 'docs-tooling');
    assert.equal(resolveBaseModuleForRule('RFC-001', 'non-existent'), 'engineering-contracts');
  });

  it('resolves MUST/SHOULD cues and normalizes overrides', () => {
    assert.deepEqual(resolveCuesForRule('RFC-005', 'MUST'), ['ALWAYS', 'DOCS', 'PRE-VERIFY']);
    assert.deepEqual(resolveCuesForRule('RFC-005', 'SHOULD'), ['DOCS', 'PRE-VERIFY']);
    assert.deepEqual(resolveCuesForRule('RFC-001', 'SHOULD', ['pre-pr', 'PRE-PR']), ['PRE-PR']);
  });

  it('renders front matter and anchored rule sections', () => {
    const meta = CANONICAL_BASE_MODULES[0]!;
    const md = renderCompiledModuleMarkdown(meta, [
      {
        id: 'RFC-004-TEST',
        scope: 'global',
        tier: 'MUST',
        title: 'Test rule',
        cues: ['ALWAYS'],
        module: meta.name,
        anchor: 'RFC-004-TEST',
        why: 'Reason here.',
        fixSuggestion: 'Fix here.',
      },
    ]);
    assert.match(md, /^---\ndescription: .+\n---\n/);
    assert.match(md, /<!-- rule:RFC-004-TEST -->/);
    assert.match(md, /\*\*Why:\*\* Reason here\./);
  });
});
