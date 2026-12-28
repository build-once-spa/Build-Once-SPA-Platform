import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_CHANGESET_POLICY } from '#config/defaults/changesetDefaults.ts';
import { renderPrTemplate } from '../prTemplate.ts';

describe('renderPrTemplate', () => {
  it('renders configured template sections, custom prompts, and checklist items', () => {
    const policy = {
      ...DEFAULT_CHANGESET_POLICY,
      requiredTemplateSections: ['Overview', 'Verification Checklist', 'Operational Readiness Checklist', 'Custom'],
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
});
