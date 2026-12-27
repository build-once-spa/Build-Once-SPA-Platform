import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { evaluateChangeset } from '../prGate.ts';

describe('evaluateChangeset', () => {
  it('passes valid conventional changeset with required sections and closing ticket ref', () => {
    const body = [
      'Closes #42',
      '## Overview\nAdds feature.',
      '## Description\nDetails here.',
      '## Testing Instructions\nRan npm test.',
      '## Operational Readiness Checklist',
      '- [ ] **Compatibility & Rollback:** Additive change.',
      '- [ ] **Monitoring & Verification:** Tests pass.',
      '- [ ] **Safety & Privacy:** No secrets.',
    ].join('\n\n');

    const report = evaluateChangeset({
      title: 'feat(core): support clean gate',
      body,
      changedFiles: [{ path: 'packages/governance/src/a.ts', additions: 5, deletions: 1 }],
    });

    assert.equal(report.ok, true);
    assert.deepEqual(report.detectedTicketRefs, ['#42']);
    assert.equal(report.countedDiffLines, 6);
  });

  it('rejects missing body sections, missing ticket links, and unjustified exemption labels', () => {
    const report = evaluateChangeset({
      title: 'invalid title',
      body: 'No sections or ticket.',
      labels: ['hotfix'],
      changedFiles: [],
    });

    assert.equal(report.ok, false);
    assert.ok(report.findings.some((f) => f.code === 'MISSING_BODY_SECTIONS'));
    assert.ok(report.findings.some((f) => f.code === 'INVALID_CONVENTIONAL_TITLE'));
    assert.ok(report.findings.some((f) => f.code === 'UNJUSTIFIED_TICKET_EXEMPTION'));
  });
});
