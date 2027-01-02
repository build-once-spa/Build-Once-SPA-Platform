import assert from 'node:assert/strict';
import os from 'node:os';
import { describe, it } from 'node:test';
import { DEFAULT_PR_POLICY } from '#config/defaults/changesetDefaults.ts';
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
      rootDir: os.tmpdir(),
      title: 'feat(core): support clean gate',
      body,
      changedFiles: [{ path: 'packages/governance/src/a.ts', additions: 5, deletions: 1 }],
    });

    assert.equal(report.ok, true);
    assert.deepEqual(report.detectedTicketRefs, ['#42']);
    assert.equal(report.countedDiffLines, 6);
  });

  it('rejects missing body sections, missing ticket links, and unjustified exemption labels when mode is error', () => {
    const report = evaluateChangeset(
      {
        title: 'invalid title',
        body: 'No sections or ticket.',
        labels: ['hotfix'],
        changedFiles: [],
      },
      {
        ...DEFAULT_PR_POLICY,
        requiredBodySectionsMode: 'error',
        conventionalTitle: { ...DEFAULT_PR_POLICY.conventionalTitle, mode: 'error' },
        ticketPolicy: { ...DEFAULT_PR_POLICY.ticketPolicy, mode: 'error' },
      },
    );

    assert.equal(report.ok, false);
    assert.ok(report.findings.some((f) => f.code === 'MISSING_BODY_SECTIONS'));
    assert.ok(report.findings.some((f) => f.code === 'INVALID_CONVENTIONAL_TITLE'));
    assert.ok(report.findings.some((f) => f.code === 'UNJUSTIFIED_TICKET_EXEMPTION'));
  });

  it('warns by default on PR-metadata checks and keeps publishSafety strictly error', () => {
    const warnReport = evaluateChangeset({
      title: 'invalid title',
      body: 'No sections or ticket.',
      labels: ['hotfix'],
      changedFiles: [{ path: 'src/views/app.ts', additions: 800, deletions: 0 }],
    });

    assert.equal(warnReport.ok, true);
    assert.ok(warnReport.findings.some((f) => f.code === 'MISSING_BODY_SECTIONS' && f.severity === 'warn'));
    assert.ok(warnReport.findings.some((f) => f.code === 'INVALID_CONVENTIONAL_TITLE' && f.severity === 'warn'));
    assert.ok(warnReport.findings.some((f) => f.code === 'UNJUSTIFIED_TICKET_EXEMPTION' && f.severity === 'warn'));
    assert.ok(warnReport.findings.some((f) => f.code === 'DIFF_SIZE_WARN' && f.severity === 'warn'));
    assert.ok(warnReport.findings.some((f) => f.code === 'MISSING_VISUAL_EVIDENCE' && f.severity === 'warn'));

    const syntheticKey = ['AKIA', '1234567890ABCDEF'].join('');
    const secretReport = evaluateChangeset({
      title: 'invalid title',
      body: 'No sections or ticket.',
      changedFiles: [{
        path: '.env',
        additions: 1,
        deletions: 0,
        patch: `+SECRET=${syntheticKey}`,
      }],
    });

    assert.equal(secretReport.ok, false);
    assert.ok(secretReport.findings.some((f) => f.code === 'FORBIDDEN_FILE' && f.severity === 'error'));
    const forbiddenContent = secretReport.findings.find(
      (f) => f.code === 'FORBIDDEN_CONTENT' && f.severity === 'error',
    );
    assert.ok(forbiddenContent);
    assert.match(forbiddenContent.message, /\.env/);
    assert.match(forbiddenContent.message, /added diff line 1/);
    assert.match(forbiddenContent.message, /redacted: "AKIA…\[20 chars\]"/);
    assert.equal(forbiddenContent.message.includes(syntheticKey), false);
  });
});
