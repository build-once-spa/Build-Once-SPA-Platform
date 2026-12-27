import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  renderOperationalChecklistMarkdown,
  resolveOperationalChecklist,
  validateOperationalChecklist,
} from '../operationalChecklist.ts';

describe('operationalChecklist', () => {
  it('resolves diff-scoped domains and renders Markdown checklist', () => {
    const resolved = resolveOperationalChecklist(['infra/iam.ts']);
    assert.ok(resolved.domains.includes('cloud-iam-or-backend'));
    assert.ok(resolved.floorItems.length >= 3);

    const md = renderOperationalChecklistMarkdown(['infra/iam.ts']);
    assert.match(md, /## Operational Readiness Checklist/);
    assert.match(md, /### Universal Floor/);
    assert.match(md, /### Context Extensions/);
  });

  it('validates floor items and triggered domains in warn/error/disabled modes', () => {
    const bad = validateOperationalChecklist('## Overview\n', ['infra/iam.ts'], { enabled: true, mode: 'error' });
    assert.equal(bad.ok, false);
    assert.ok(bad.missingFloorIds.length > 0);
    assert.ok(bad.missingDomains.includes('cloud-iam-or-backend'));

    const disabled = validateOperationalChecklist('', ['infra/iam.ts'], { enabled: false, mode: 'error' });
    assert.equal(disabled.ok, true);
  });
});
