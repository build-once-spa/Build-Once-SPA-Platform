import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildPrTemplate } from '#create-app/templates/prTemplateBuilder';

describe('prTemplateBuilder', () => {
  it('renders canonical PR template sections with Linked Issue first and checklists last', () => {
    const md = buildPrTemplate();
    const idxTicket = md.indexOf('## Linked Issue / Ticket');
    const idxOverview = md.indexOf('## Overview');
    const idxChecklist = md.indexOf('## PR Checklist');
    const idxOps = md.indexOf('## Operational Readiness Checklist');

    assert.ok(idxTicket >= 0);
    assert.ok(idxTicket < idxOverview);
    assert.ok(idxOverview < idxChecklist);
    assert.ok(idxChecklist < idxOps);
  });
});
