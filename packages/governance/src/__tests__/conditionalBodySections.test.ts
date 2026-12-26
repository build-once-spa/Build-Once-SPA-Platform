import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  DEFAULT_PR_POLICY,
  dispatchGovernanceCli,
  evaluateChangeset,
  renderConditionalBodySectionsMarkdown,
  resolveConditionalBodySections,
  validateConditionalBodySections,
  type ConditionalPrBodySectionConfig,
} from '../index.ts';

const SECTIONS: readonly ConditionalPrBodySectionConfig[] = [
  {
    section: 'Merge Queue',
    mode: 'error',
    changedFileGlobs: ['.github/workflows/**'],
    guidance: 'Write the ordered merge queue or a no-queue exemption.',
  },
  {
    section: 'Commands/Method',
    mode: 'error',
    labelsAny: ['context:provenance'],
    guidance: 'List observable commands and computation method.',
  },
  {
    section: 'Progress/Checkpoints',
    mode: 'warn',
    changedFileGlobs: ['packages/governance/src/handoff/**'],
  },
];

const BASE_BODY = `## Overview
Adds dynamic context-triggered PR sections.

Closes #42

## Description
- Triggered only when changed files or labels match.

## Testing Instructions
1. Run npm test.

## Operational Readiness Checklist
- [x] Rollback: revert PR cleanly
- [x] Backward compatibility: additive change
- [x] Monitoring: post-merge smoke check green
- [x] Safety: deterministic gates verified
`;

describe('context-triggered PR body sections', () => {
  it('should resolve zero sections when neither changed files nor labels match context triggers', () => {
    const input = { changedPaths: ['README.md'], labels: ['docs'] };
    const resolved = resolveConditionalBodySections(input, SECTIONS);
    assert.deepEqual(resolved, []);
    assert.equal(renderConditionalBodySectionsMarkdown(input, SECTIONS), '');
    assert.deepEqual(validateConditionalBodySections(BASE_BODY, input, SECTIONS).findings, []);
  });

  it('should trigger matching sections by changed files or labels and render guidance only for triggered ones', () => {
    const input = { changedPaths: ['.github/workflows/ci.yml'], labels: [] };
    const resolved = resolveConditionalBodySections(input, SECTIONS);
    assert.deepEqual(resolved.map((rule) => rule.section), ['Merge Queue']);

    const markdown = renderConditionalBodySectionsMarkdown(input, SECTIONS);
    assert.match(markdown, /^## Merge Queue/);
    assert.match(markdown, /Write the ordered merge queue/);
    assert.doesNotMatch(markdown, /Commands\/Method|Progress\/Checkpoints/);

    const validation = validateConditionalBodySections(BASE_BODY, input, SECTIONS);
    assert.equal(validation.ok, false);
    assert.deepEqual(validation.missingSections, ['Merge Queue']);
    assert.equal(validation.findings[0]?.code, 'CONDITIONAL_BODY_SECTION_ERROR');
    assert.equal(validation.findings[0]?.severity, 'error');

    const labelInput = { changedPaths: ['docs/note.md'], labels: ['context:provenance'] };
    const labelValidation = validateConditionalBodySections(BASE_BODY, labelInput, SECTIONS);
    assert.deepEqual(labelValidation.triggeredSections, ['Commands/Method']);
    assert.equal(labelValidation.findings[0]?.code, 'CONDITIONAL_BODY_SECTION_ERROR');
  });

  it('should keep warn-mode missing sections non-blocking while passing when required headings exist', () => {
    const input = { changedPaths: ['packages/governance/src/handoff/artifactGate.ts'], labels: [] };
    const missing = validateConditionalBodySections(BASE_BODY, input, SECTIONS);
    assert.equal(missing.ok, true);
    assert.equal(missing.findings[0]?.code, 'CONDITIONAL_BODY_SECTION_WARN');
    assert.equal(missing.findings[0]?.severity, 'warn');

    const passBody = `${BASE_BODY}\n## Progress/Checkpoints\n- start: ran tests\n`;
    assert.equal(validateConditionalBodySections(passBody, input, SECTIONS).ok, true);
    assert.deepEqual(validateConditionalBodySections(passBody, input, SECTIONS).missingSections, []);
  });

  it('should fail check-changeset only when a triggered section is missing and pass with rendered sections', () => {
    const policy = { ...DEFAULT_PR_POLICY, conditionalPrBodySections: SECTIONS };
    const input = {
      title: 'feat(ci): update workflow',
      body: BASE_BODY,
      changedFiles: [{ path: '.github/workflows/ci.yml', additions: 2, deletions: 1 }],
      labels: ['context:provenance'],
    };
    const failed = evaluateChangeset(input, policy);
    assert.equal(failed.ok, false);
    assert.ok(failed.findings.some((finding) => finding.code === 'CONDITIONAL_BODY_SECTION_ERROR'));

    const withSections = `${BASE_BODY}\n## Merge Queue\nNo ordered merge queue required — single workflow update.\n\n## Commands/Method\n\`npm test\` — source: workflow test suite; computed: assertion results.\n`;
    const passed = evaluateChangeset({ ...input, body: withSections }, policy);
    assert.equal(passed.ok, true);
    assert.equal(passed.findings.filter((finding) => finding.code.includes('CONDITIONAL')).length, 0);
  });

  it('should render triggered context sections and checklist via render-checklist CLI', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-cli-context-sections-'));
    try {
      fs.writeFileSync(
        path.join(dir, 'build-once-spa.config.json'),
        JSON.stringify({ changesetPolicy: { conditionalPrBodySections: SECTIONS } }),
      );
      const res = await dispatchGovernanceCli(
        ['render-checklist', '--root', dir, '--files', '.github/workflows/ci.yml,packages/governance/src/handoff/artifactGate.ts', '--labels', 'context:provenance', '--format', 'json'],
        { cwd: dir },
      );
      assert.equal(res.ok, true);
      const data = res.body.data as { conditionalSections: readonly string[]; markdown: string };
      assert.deepEqual(data.conditionalSections, ['Merge Queue', 'Commands/Method', 'Progress/Checkpoints']);
      assert.match(data.markdown, /^## Merge Queue/);
      assert.match(data.markdown, /## Operational Readiness Checklist/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
