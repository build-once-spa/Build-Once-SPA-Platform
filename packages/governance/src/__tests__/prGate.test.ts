import assert from 'node:assert/strict';
import os from 'node:os';
import { describe, it } from 'node:test';

import {
  DEFAULT_PR_POLICY,
  evaluatePullRequest,
  extractClosingTicketRefs,
} from '../index.ts';

const VALID_BODY = `## Overview
Implements feature cleanly.

Closes #42

## Description
- Adds parameterized gate.

## Testing Instructions
1. Run npm test.

## Operational Readiness Checklist
- [x] Rollback: revert PR cleanly
- [x] Backward compatibility: additive change verified
- [x] Monitoring: post-merge smoke check green
- [x] Safety: deterministic gates and publish safety verified
`;

describe('extractClosingTicketRefs', () => {
  it('should extract same-repo and cross-repo closing keywords', () => {
    const refs = extractClosingTicketRefs('Fixes #12 and resolves owner/other-repo#99.');
    assert.deepEqual(refs, ['#12', 'owner/other-repo#99']);
  });

  it('should ignore cross-repo references when allowCrossRepo is false', () => {
    const refs = extractClosingTicketRefs('Closes owner/other#99 and Fixes #7', undefined, false);
    assert.deepEqual(refs, ['#7']);
  });
});

const STRICT_PR_POLICY = {
  ...DEFAULT_PR_POLICY,
  requiredBodySectionsMode: 'error' as const,
  conventionalTitle: { ...DEFAULT_PR_POLICY.conventionalTitle, mode: 'error' as const },
  ticketPolicy: { ...DEFAULT_PR_POLICY.ticketPolicy, mode: 'error' as const },
};

describe('evaluatePullRequest', () => {
  it('should pass when sections, conventional title, closing ticket, and files are compliant', () => {
    const report = evaluatePullRequest({
      rootDir: os.tmpdir(),
      title: 'feat(governance): add parameterized PR policy gate',
      body: VALID_BODY,
      changedFiles: [{ path: 'packages/governance/src/pr/prGate.ts', additions: 40, deletions: 5 }],
    });

    assert.equal(report.ok, true);
    assert.deepEqual(report.detectedTicketRefs, ['#42']);
    assert.equal(report.findings.length, 0);
  });

  it('should warn by default on missing body sections, non-conventional title, and missing ticket link while keeping publishSafety as error', () => {
    const warnReport = evaluatePullRequest({
      title: 'Updated stuff',
      body: 'Quick change without sections or issue',
    });

    assert.equal(warnReport.ok, true);
    const codes = warnReport.findings.map((f) => f.code);
    assert.ok(codes.includes('MISSING_BODY_SECTIONS'));
    assert.ok(codes.includes('INVALID_CONVENTIONAL_TITLE'));
    assert.ok(codes.includes('MISSING_TICKET_LINK'));
    assert.ok(warnReport.findings.every((f) => f.severity === 'warn'));

    const secretReport = evaluatePullRequest({
      title: 'Updated stuff',
      body: 'Quick change without sections or issue',
      changedFiles: [{ path: '.env.local', additions: 1, deletions: 0 }],
    });
    assert.equal(secretReport.ok, false);
    assert.ok(secretReport.findings.some((f) => f.code === 'FORBIDDEN_FILE' && f.severity === 'error'));
  });

  it('should fail on missing body sections, non-conventional title, and missing ticket link when mode is error', () => {
    const report = evaluatePullRequest(
      {
        title: 'Updated stuff',
        body: 'Quick change without sections or issue',
      },
      STRICT_PR_POLICY,
    );

    assert.equal(report.ok, false);
    const codes = report.findings.map((f) => f.code);
    assert.ok(codes.includes('MISSING_BODY_SECTIONS'));
    assert.ok(codes.includes('INVALID_CONVENTIONAL_TITLE'));
    assert.ok(codes.includes('MISSING_TICKET_LINK'));
  });

  it('should honor narrow human-applied exemption labels, bot actors, and release branch exemptions', () => {
    const bodyNoTicket = VALID_BODY.replace('Closes #42', '');

    const byRefs = evaluatePullRequest({
      title: 'chore(infra): update shared workflow pin',
      body: `${bodyNoTicket}\nRefs #99`,
      labels: ['chore:no-ticket'],
    });
    assert.equal(byRefs.ok, true);
    assert.match(byRefs.ticketExemptReason ?? '', /exempt label "chore:no-ticket".*Refs #99/);

    const byJustification = evaluatePullRequest({
      title: 'fix(prod): restore checkout hotfix path',
      body: `${bodyNoTicket}\nHotfix justification: urgent production outage mitigation`,
      labels: ['hotfix'],
    });
    assert.equal(byJustification.ok, true);
    assert.match(byJustification.ticketExemptReason ?? '', /exempt label "hotfix".*explicit justification/);

    const byActor = evaluatePullRequest({
      title: 'chore(deps): bump vite',
      body: bodyNoTicket,
      author: 'dependabot[bot]',
      labels: ['dependencies'],
    });
    assert.equal(byActor.ok, true);
    assert.match(byActor.ticketExemptReason ?? '', /exempt actor/);

    const byBranch = evaluatePullRequest({
      title: 'chore(release): cut v0.2.0',
      body: bodyNoTicket,
      headBranch: 'release/v0.2.0',
    });
    assert.equal(byBranch.ok, true);
    assert.match(byBranch.ticketExemptReason ?? '', /exempt branch/);
  });

  it('should reject unjustified exemption labels and dependencies-label-only bypasses', () => {
    const bodyNoTicket = VALID_BODY.replace('Closes #42', '');

    const unjustified = evaluatePullRequest(
      {
        title: 'chore(docs): routine update',
        body: bodyNoTicket,
        labels: ['chore:no-ticket'],
      },
      STRICT_PR_POLICY,
    );
    assert.equal(unjustified.ok, false);
    assert.equal(unjustified.ticketExemptReason, null);
    assert.ok(unjustified.findings.some((f) => f.code === 'UNJUSTIFIED_TICKET_EXEMPTION'));

    const dependenciesLabel = evaluatePullRequest(
      {
        title: 'chore(deps): bump vite',
        body: bodyNoTicket,
        author: 'contributor',
        labels: ['dependencies'],
      },
      STRICT_PR_POLICY,
    );
    assert.equal(dependenciesLabel.ok, false);
    assert.ok(dependenciesLabel.findings.some((f) => f.code === 'MISSING_TICKET_LINK'));
  });

  it('should flag forbidden files, secret content patterns, and diff budget warnings while excluding lockfiles', () => {
    const report = evaluatePullRequest(
      {
        title: 'feat(ci): test safety checks',
        body: VALID_BODY,
        changedFiles: [
          { path: 'package-lock.json', additions: 5000, deletions: 0 },
          { path: '.env.local', additions: 2, deletions: 0 },
          {
            path: 'src/config.ts',
            additions: 650,
            deletions: 0,
            patch: `+const key = "${'AKIA'}1234567890ABCDEF";`,
          },
        ],
      },
      DEFAULT_PR_POLICY,
    );

    assert.equal(report.ok, false);
    assert.equal(report.countedDiffLines, 652);
    const codes = report.findings.map((f) => f.code);
    assert.ok(codes.includes('FORBIDDEN_FILE'));
    assert.ok(codes.includes('FORBIDDEN_CONTENT'));
    assert.ok(codes.includes('DIFF_SIZE_WARN'));
  });
});
