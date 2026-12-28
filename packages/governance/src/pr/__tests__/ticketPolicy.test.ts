import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_PR_POLICY } from '#config/defaults/changesetDefaults.ts';
import {
  collectExemptionEvidence,
  extractClosingTicketRefs,
  resolveTicketExemption,
} from '../ticketPolicy.ts';

describe('ticketPolicy', () => {
  it('extracts GitHub, GitLab, and Jira closing refs and enforces allowCrossRepo', () => {
    const body = 'Closes #12, Fixes acme/lib#99, Resolves grp/sub/app!4, Closes PROJ-88';
    assert.deepEqual(
      extractClosingTicketRefs(body, DEFAULT_PR_POLICY.ticketPolicy.closingKeywords, true),
      ['#12', 'acme/lib#99', 'grp/sub/app!4', 'PROJ-88'],
    );
    assert.deepEqual(
      extractClosingTicketRefs(body, DEFAULT_PR_POLICY.ticketPolicy.closingKeywords, false),
      ['#12', 'PROJ-88'],
    );
  });

  it('resolves exempt actors, branches, and justified/unjustified exemption labels', () => {
    const policy = DEFAULT_PR_POLICY.ticketPolicy;
    assert.match(resolveTicketExemption({ body: '', author: 'dependabot[bot]' }, policy).reason ?? '', /exempt actor/);
    assert.match(resolveTicketExemption({ body: '', headBranch: 'release/v1.0' }, policy).reason ?? '', /exempt branch/);

    const unjustified = resolveTicketExemption({ body: 'quick fix', labels: ['hotfix'] }, policy);
    assert.equal(unjustified.invalidLabel, 'hotfix');

    const justified = resolveTicketExemption({ body: 'Hotfix justification: restore prod login flow immediately.', labels: ['hotfix'] }, policy);
    assert.match(justified.reason ?? '', /explicit justification/);
    assert.equal(collectExemptionEvidence('Refs #55').justified, true);
  });
});
