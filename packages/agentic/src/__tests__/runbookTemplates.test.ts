import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_MODEL_COST_RULES,
  DEFAULT_MODEL_ROLE_TIERS,
  DEFAULT_TASK_RUNBOOK_ENTRIES,
  DEFAULT_TASK_RUNBOOK_VARIABLES,
  checkModelGuideDrift,
  checkTaskRunbookDrift,
  renderModelGuideTemplate,
  renderTaskRunbookTemplate,
  sanitizeTemplateText,
  substituteTemplatePlaceholders,
} from '../templates/index.ts';

describe('Runbook and model-guide templates (#300)', () => {
  it('should render a vendor-neutral model guide with Planner/Executor/Mechanical tiers and C0-C3 cost rules', () => {
    const result = renderModelGuideTemplate();
    assert.equal(result.ok, true);
    assert.equal(result.kind, 'model-guide');
    assert.equal(result.findings.length, 0);
    assert.equal(DEFAULT_MODEL_ROLE_TIERS.length, 3);
    assert.equal(DEFAULT_MODEL_COST_RULES.length, 4);

    for (const heading of ['Planner (`planner`)', 'Executor (`executor`)', 'Mechanical (`mechanical`)']) {
      assert.equal(result.markdown.includes(heading), true, `missing ${heading}`);
    }
    for (const costClass of ['`C0`', '`C1`', '`C2`', '`C3`']) {
      assert.equal(result.markdown.includes(costClass), true, `missing ${costClass}`);
    }
    assert.ok(result.bytes <= result.maxBytes);
  });

  it('should merge consumer roleTier, costRoutingRule, and extraSection overlays deterministically', () => {
    const result = renderModelGuideTemplate({
      title: 'Team Model Guide for {{orgName}}',
      variables: { orgName: 'Acme Platform' },
      roleTiers: [
        {
          tier: 'mechanical',
          title: 'Mechanical',
          primaryCapabilities: ['Formatting and lint autofixes for {{orgName}}'],
          defaultModels: ['Local open-weight coder (`C0`)'],
        },
      ],
      extraSections: [
        { heading: 'Second Section', body: 'Order 200', order: 200 },
        { heading: 'First Section', body: 'Order 10', order: 10 },
      ],
    });

    assert.equal(result.ok, true);
    assert.match(result.markdown, /# Team Model Guide for Acme Platform/);
    assert.match(result.markdown, /Formatting and lint autofixes for Acme Platform/);
    assert.ok(result.markdown.indexOf('## First Section') < result.markdown.indexOf('## Second Section'));
    assert.deepEqual(result.placeholdersResolved, ['orgName']);
  });

  it('should render recurring task runbook with consumer task, command, and variable overlays', () => {
    assert.equal(DEFAULT_TASK_RUNBOOK_ENTRIES.length, 3);
    assert.equal(DEFAULT_TASK_RUNBOOK_VARIABLES['packageManager'], 'npm');

    const result = renderTaskRunbookTemplate({
      variables: { testCommand: 'npm run test:unit', customTarget: 'edge-gateway' },
      commandOverrides: {
        'verify-workspace': ['npm run typecheck', '{{testCommand}}'],
      },
      tasks: [
        {
          id: 'deploy-preview',
          title: 'Deploy Preview Environment',
          summary: 'Validate preview bundle for {{customTarget}}.',
          roleTier: 'executor',
          commands: ['npm run deploy:preview -- --target {{customTarget}}'],
          verification: ['Preview health endpoint returns 200 OK.'],
        },
      ],
    });

    assert.equal(result.ok, true);
    assert.match(result.markdown, /npm run test:unit/);
    assert.match(result.markdown, /<!-- task:deploy-preview -->/);
    assert.match(result.markdown, /--target edge-gateway/);
    assert.equal(result.placeholdersResolved.includes('customTarget'), true);
  });

  it('should sanitize workstation paths and fail closed on unresolved placeholders, secrets, and over-budget output', () => {
    const fakeMacPath = ['/Users', 'sampledev', 'workspace', 'repo'].join('/');
    const fakeWinPath = ['C:', 'Users', 'sampledev', 'repo'].join('\\');
    const sanitized = sanitizeTemplateText(`Paths: ${fakeMacPath} and ${fakeWinPath}`);
    assert.equal(sanitized.sanitizedCount, 2);
    assert.equal(sanitized.text.includes('sampledev'), false);
    assert.equal(sanitized.text, 'Paths: ~/workspace/repo and ~\\repo');

    const subs = substituteTemplatePlaceholders('Hello {{known}} and {{missingKey}}', { known: 'world' });
    assert.deepEqual(subs.resolved, ['known']);
    assert.deepEqual(subs.unresolved, ['missingKey']);

    const unresolved = renderTaskRunbookTemplate({
      tasks: [
        {
          id: 'broken-task',
          title: 'Broken Task',
          summary: 'Uses {{missingVar}}.',
          commands: ['echo ok'],
        },
      ],
    });
    assert.equal(unresolved.ok, false);
    assert.equal(unresolved.findings.some((f) => f.code === 'unresolved-placeholder' && f.field === 'missingVar'), true);

    const fakeSecret = ['ghp', 'A'.repeat(24)].join('_');
    const withSecret = renderModelGuideTemplate({
      extraSections: [{ heading: 'Leak', body: `Token: ${fakeSecret}` }],
    });
    assert.equal(withSecret.ok, false);
    assert.equal(withSecret.findings.some((f) => f.code === 'unsafe-secret'), true);

    const overBudget = renderTaskRunbookTemplate({
      maxBytes: 256,
    });
    assert.equal(overBudget.ok, false);
    assert.equal(overBudget.findings.some((f) => f.code === 'budget-exceeded'), true);

    const unknownOverride = renderTaskRunbookTemplate({
      commandOverrides: { 'non-existent-task': ['echo hi'] },
    });
    assert.equal(unknownOverride.ok, false);
    assert.equal(unknownOverride.findings.some((f) => f.code === 'invalid-template-input'), true);
  });

  it('should detect template drift and confirm deterministic output across invocations', () => {
    const rendered = renderModelGuideTemplate();
    const cleanDrift = checkModelGuideDrift(rendered.markdown);
    assert.equal(cleanDrift.ok, true);
    assert.equal(cleanDrift.drifted, false);
    assert.equal(cleanDrift.deterministic, true);

    const staleDrift = checkModelGuideDrift(`${rendered.markdown}\n<!-- stale -->`);
    assert.equal(staleDrift.ok, false);
    assert.equal(staleDrift.drifted, true);
    assert.equal(staleDrift.deterministic, true);

    const runbook = renderTaskRunbookTemplate();
    const runbookClean = checkTaskRunbookDrift(runbook.markdown);
    assert.equal(runbookClean.ok, true);
    assert.equal(runbookClean.drifted, false);
  });
});
