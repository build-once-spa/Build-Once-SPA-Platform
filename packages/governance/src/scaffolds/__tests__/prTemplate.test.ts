import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_CHANGESET_POLICY } from '#config/defaults/changesetDefaults.ts';
import { validateOperationalChecklist } from '#pr/operationalChecklist.ts';
import { renderPrTemplate } from '../prTemplate.ts';

describe('renderPrTemplate', () => {
  it('renders configured template sections, custom prompts, and checklist items', () => {
    const policy = {
      ...DEFAULT_CHANGESET_POLICY,
      requiredTemplateSections: [
        'Overview',
        'Verification Checklist',
        'Operational Readiness Checklist',
        'Custom',
      ],
    };

    const md = renderPrTemplate(policy, {
      sectionPrompts: { Custom: 'Custom prompt body' },
      checklistItems: ['npm test passed'],
    });

    assert.match(md, /## Overview/);
    assert.match(md, /## Verification Checklist\n- \[ \] npm test passed/);
    assert.match(md, /## Operational Readiness Checklist[\s\S]*- \[ \] npm test passed/);
    assert.match(md, /## Custom\nCustom prompt body/);
  });

  it('renders canonical default section order with Linked Issue / Ticket first and PR Checklist last before Operational Readiness', () => {
    const md = renderPrTemplate(DEFAULT_CHANGESET_POLICY, {});
    const idxTicket = md.indexOf('## Linked Issue / Ticket');
    const idxOverview = md.indexOf('## Overview');
    const idxReviewer = md.indexOf('## Reviewer Roles');
    const idxChecklist = md.indexOf('## PR Checklist');
    const idxOps = md.indexOf('## Operational Readiness Checklist');

    assert.ok(idxTicket >= 0);
    assert.ok(idxTicket < idxOverview);
    assert.ok(idxOverview < idxReviewer);
    assert.ok(idxReviewer < idxChecklist);
    assert.ok(idxChecklist < idxOps);
    assert.match(md, /## Reviewer Roles\n- \*\*Major Reviewer/);
    assert.match(md, /## PR Checklist\n- \[ \] \*\*Overview Added\*\*/);
  });

  it('passes validateOperationalChecklist in error mode when all generated template boxes are checked', () => {
    const generated = renderPrTemplate(DEFAULT_CHANGESET_POLICY, {});
    const checkedBody = generated.replaceAll('- [ ]', '- [x]');
    const result = validateOperationalChecklist(checkedBody, ['README.md'], {
      enabled: true,
      mode: 'error',
    });

    assert.equal(result.ok, true);
    assert.deepEqual(result.missingFloorIds, []);
    assert.deepEqual(result.findings, []);
  });
});
