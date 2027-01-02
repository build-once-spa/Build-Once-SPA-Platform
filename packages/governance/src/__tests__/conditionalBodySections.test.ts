import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  dispatchGovernanceCli,
  renderConditionalBodySectionsMarkdown,
  resolveConditionalBodySections,
  validateConditionalBodySections,
} from '../index.ts';
import type { ConditionalPrBodySectionConfig } from '../index.ts';

const SECTIONS: readonly ConditionalPrBodySectionConfig[] = [{
  section: 'Merge Queue',
  mode: 'error',
  changedFileGlobs: ['.github/workflows/**'],
  guidance: 'Write the ordered queue or a no-queue exemption.',
}, {
  section: 'Commands/Method',
  mode: 'error',
  labelsAny: ['context:provenance'],
}, {
  section: 'Progress/Checkpoints',
  mode: 'warn',
  changedFileGlobs: ['packages/governance/src/handoff/**'],
}];
const BODY = '## Overview\nx\n\nCloses #42\n\n## Description\nx\n\n## Testing Instructions\nx\n\n## Operational Readiness Checklist\n- [x] Rollback: revert\n- [x] Backward compatibility: additive\n- [x] Monitoring: post-merge smoke\n- [x] Safety: deterministic gates\n';

describe('context-triggered PR body sections', () => {
  it('should resolve and render only sections matching changed files or labels', () => {
    assert.deepEqual(resolveConditionalBodySections({ changedPaths: ['README.md'], labels: [] }, SECTIONS), []);
    const pathInput = { changedPaths: ['.github/workflows/ci.yml'], labels: [] };
    const markdown = renderConditionalBodySectionsMarkdown(pathInput, SECTIONS);
    assert.match(markdown, /^## Merge Queue/);
    assert.doesNotMatch(markdown, /Commands\/Method|Progress\/Checkpoints/);
  });

  it('should validate only triggered sections and honor error versus warn modes', () => {
    const error = validateConditionalBodySections(BODY, { changedPaths: ['.github/workflows/ci.yml'] }, SECTIONS);
    assert.deepEqual(error.missingSections, ['Merge Queue']);
    assert.equal(error.findings[0]?.code, 'CONDITIONAL_BODY_SECTION_ERROR');
    const warn = validateConditionalBodySections(BODY, { changedPaths: ['packages/governance/src/handoff/artifactGate.ts'] }, SECTIONS);
    assert.equal(warn.findings[0]?.code, 'CONDITIONAL_BODY_SECTION_WARN');
    assert.equal(validateConditionalBodySections(`${BODY}\n## Merge Queue\nNo ordered merge queue required — single workflow.\n`, { changedPaths: ['.github/workflows/ci.yml'] }, SECTIONS).ok, true);
  });

  it('should render triggered sections via render-checklist and enforce them via check-changeset CLI', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-dynamic-sections-'));
    try {
      fs.writeFileSync(path.join(dir, 'build-once-spa.config.json'), JSON.stringify({ changesetPolicy: { conditionalPrBodySections: SECTIONS } }));
      const renderRes = await dispatchGovernanceCli([
        'render-checklist',
        '--root',
        dir,
        '--files',
        '.github/workflows/ci.yml,packages/governance/src/handoff/artifactGate.ts',
        '--labels',
        'context:provenance',
        '--format',
        'json',
      ], { cwd: dir });
      assert.deepEqual((renderRes.body.data as { conditionalSections: readonly string[] }).conditionalSections, ['Merge Queue', 'Commands/Method', 'Progress/Checkpoints']);

      const failed = await dispatchGovernanceCli([
        'check-changeset',
        '--root',
        dir,
        '--title',
        'feat(ci): update workflow',
        '--body',
        BODY,
        '--labels',
        'context:provenance',
      ], { cwd: dir });
      assert.equal(failed.ok, false);
      assert.ok((failed.body.data as { findings: readonly { code: string }[] }).findings.some((f) => f.code === 'CONDITIONAL_BODY_SECTION_ERROR'));
      const fixed = `${BODY}\n## Commands/Method\nnpm test — source: workflow tests; computed: assertions.\n`;
      const passed = await dispatchGovernanceCli([
        'check-changeset',
        '--root',
        dir,
        '--title',
        'feat(ci): update workflow',
        '--body',
        fixed,
        '--labels',
        'context:provenance',
      ], { cwd: dir });
      assert.equal(passed.ok, true);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });
});
