import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  extractMarkdownSection,
  hasValidIndivisibleRationale,
  resolveCriteriaCount,
  resolveEffortPoints,
  resolvePhaseCount,
  resolveRepoCount,
} from '../taskSoftCapSignals.ts';

describe('ticketCreation/taskSoftCapSignals', () => {
  it('extracts Markdown sections and validates Indivisible Rationale reason + owner', () => {
    const body = '## Summary\nHi\n\n## Indivisible Rationale\n- Reason: Atomic migration.\n- Owner: @alice\n\n## Verification\n- Done';
    assert.match(extractMarkdownSection(body, 'Indivisible Rationale') ?? '', /Atomic migration/);
    assert.equal(hasValidIndivisibleRationale(body), true);
    assert.equal(hasValidIndivisibleRationale('## Indivisible Rationale\n- Owner: @alice'), false);
    assert.equal(hasValidIndivisibleRationale('## Indivisible Rationale\nNo owner provided'), false);
  });

  it('parses effort points, repo counts (ignoring paths), AC checkboxes, and phases', () => {
    assert.equal(resolveEffortPoints({
      repo: 'a/b',
      title: 't',
      body: '',
      labels: ['effort:l'],
    }), 5);
    assert.equal(resolveEffortPoints({
      repo: 'a/b',
      title: 't',
      body: '',
      labels: ['points:4'],
    }), 4);
    assert.equal(
      resolveRepoCount({
        repo: 'org-a/repo-one',
        title: 't',
        body: 'Uses src/foo.ts, CI/CD, and org-b/repo-two plus org-c/repo-three',
        labels: [],
      }),
      3,
    );
    assert.equal(
      resolveCriteriaCount({
        repo: 'a/b',
        title: 't',
        body: '## Acceptance Criteria\n- [ ] One\n- [x] Two\n## Verification\n- [ ] Ignored',
        labels: [],
      }),
      2,
    );
    assert.equal(resolvePhaseCount({
      repo: 'a/b',
      title: 't',
      body: 'Phase 1 and Phase 1 then Phase 2',
      labels: [],
    }), 2);
  });
});
