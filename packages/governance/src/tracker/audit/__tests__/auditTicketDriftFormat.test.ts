import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_PR_POLICY } from '#config/defaults/changesetDefaults.ts';
import { DEFAULT_TICKET_SYNC_POLICY } from '#config/defaults/governanceDefaults.ts';
import {
  auditMergedPrForDrift,
  buildRepeatedExemptionAnomaly,
  formatDriftAuditMarkdown,
  type ExemptionUse,
} from '../auditTicketDriftFormat.ts';

describe('auditTicketDriftFormat', () => {
  it('flags unjustified exemptions, repeated exemptions, and formats drift markdown', () => {
    const exemptions: ExemptionUse[] = [];
    const pr = {
      ref: { owner: 'a', repo: 'b', number: 7 },
      title: 'hotfix',
      body: 'missing justification',
      author: 'dev',
      headBranch: 'hotfix/1',
      labels: ['hotfix'],
      mergedAt: '2026-12-27T00:00:00Z',
      linkedIssueRefs: [],
      url: 'https://github.com/a/b/pull/7',
    };

    const anomaly = auditMergedPrForDrift('a/b', pr, DEFAULT_PR_POLICY.ticketPolicy, exemptions);
    assert.ok(anomaly);
    assert.equal(anomaly.kind, 'UNJUSTIFIED_TICKET_EXEMPTION');

    exemptions.push({ record: pr, labels: ['hotfix'] });
    const repeated = buildRepeatedExemptionAnomaly('a/b', exemptions, DEFAULT_TICKET_SYNC_POLICY.driftAudit);
    assert.equal(repeated?.kind, 'REPEATED_TICKET_EXEMPTION');

    const md = formatDriftAuditMarkdown({
      ok: false,
      reposAudited: ['a/b'],
      lookbackDays: 7,
      anomalies: [anomaly],
    });
    assert.match(md, /UNJUSTIFIED_TICKET_EXEMPTION/);
  });
});
