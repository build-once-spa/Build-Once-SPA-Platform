import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  renderConditionalBodySectionsMarkdown,
  resolveConditionalBodySections,
  validateConditionalBodySections,
} from '../conditionalBodySections.ts';

describe('conditionalBodySections', () => {
  const rules = [
    {
      section: 'Merge Queue',
      mode: 'error' as const,
      changedFileGlobs: ['packages/**'],
      guidance: 'List PRs.',
    },
    { section: 'Visual Check', mode: 'warn' as const, labelsAny: ['ui'] },
  ];

  it('resolves triggered sections by changedPaths or labelsAny and renders markdown', () => {
    const matched = resolveConditionalBodySections({ changedPaths: ['packages/a.ts'], labels: ['UI'] }, rules);
    assert.equal(matched.length, 2);

    const md = renderConditionalBodySectionsMarkdown({ changedPaths: ['packages/a.ts'] }, rules);
    assert.match(md, /## Merge Queue\n\n<!-- List PRs\. -->/);
  });

  it('validates missing triggered sections with error/warn severities', () => {
    const failed = validateConditionalBodySections('## Overview\n', { changedPaths: ['packages/a.ts'], labels: ['ui'] }, rules);
    assert.equal(failed.ok, false);
    assert.deepEqual(failed.missingSections, ['Merge Queue', 'Visual Check']);

    const warnOnly = validateConditionalBodySections('## Merge Queue\n1. a', { changedPaths: [], labels: ['ui'] }, rules);
    assert.equal(warnOnly.ok, true);
    assert.equal(warnOnly.findings[0]?.severity, 'warn');
  });
});
