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

  it('matches both deterministic-gate and safety-privacy wording for the safety floor item', () => {
    const base = [
      '## Operational Readiness Checklist',
      '- [x] Rollback: revert PR cleanly',
      '- [x] Backward compatibility: additive',
      '- [x] Monitoring: post-merge smoke',
    ];

    const withDeterministic = validateOperationalChecklist(
      [...base, '- [x] Deterministic gates and publish safety verified'].join('\n'),
      ['README.md'],
      { enabled: true, mode: 'error' },
    );
    assert.equal(withDeterministic.ok, true);
    assert.deepEqual(withDeterministic.missingFloorIds, []);

    const withPrivacy = validateOperationalChecklist(
      [...base, '- [x] Safety & Privacy (`RFC-004`): zero secrets committed'].join('\n'),
      ['README.md'],
      { enabled: true, mode: 'error' },
    );
    assert.equal(withPrivacy.ok, true);
    assert.deepEqual(withPrivacy.missingFloorIds, []);
  });
});
