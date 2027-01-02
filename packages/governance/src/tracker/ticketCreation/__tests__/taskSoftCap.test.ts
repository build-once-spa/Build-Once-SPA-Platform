import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_TASK_SOFT_CAP_POLICY,
  evaluateTaskSizingCalibration,
  evaluateTaskSoftCap,
} from '../taskSoftCap.ts';
import { isTicketTypeLabel, TICKET_TYPE_LABEL } from '../ticketTypeLabels.ts';

describe('ticketCreation/taskSoftCap (#435)', () => {
  it('exposes expected DEFAULT_TASK_SOFT_CAP_POLICY thresholds', () => {
    assert.deepEqual(DEFAULT_TASK_SOFT_CAP_POLICY, {
      mode: 'warn',
      storyThresholdPoints: 3,
      storyThresholdRepos: 3,
      storyThresholdCriteria: 9,
      epicThresholdPoints: 5,
      epicThresholdRepos: 5,
      epicThresholdPhases: 2,
      calibrationOversizedRateMax: 0.2,
    });
  });

  it('emits TASK_EXCEEDS_SOFT_CAP on type:task or type:bug exceeding Story thresholds with warn/enforce severity', () => {
    const byPoints = evaluateTaskSoftCap({
      repo: 'build-once-spa/Build-Once-SPA-Platform',
      title: 'feat: large task',
      body: '## Summary\nLarge task',
      labels: ['type:task'],
      boardFields: { effortPoints: 4 },
    });
    assert.equal(byPoints.length, 1);
    assert.equal(byPoints[0]?.code, 'TASK_EXCEEDS_SOFT_CAP');
    assert.equal(byPoints[0]?.severity, 'warn');

    const byReposAndEnforce = evaluateTaskSoftCap(
      {
        repo: 'build-once-spa/Build-Once-SPA-Platform',
        title: 'fix: cross-repo bug',
        body: 'Touches openwebclient/openwebclient and bbcawodu/portfolio as well.',
        labels: ['type:bug'],
      },
      { mode: 'enforce' },
    );
    assert.equal(byReposAndEnforce.length, 1);
    assert.equal(byReposAndEnforce[0]?.code, 'TASK_EXCEEDS_SOFT_CAP');
    assert.equal(byReposAndEnforce[0]?.severity, 'error');

    const checkboxes = Array.from({ length: 9 }, (_, i) => `- [ ] AC ${i + 1}`).join('\n');
    const byCriteria = evaluateTaskSoftCap({
      repo: 'bbcawodu/portfolio',
      title: 'feat: many criteria',
      body: `## Summary\nWork\n\n## Acceptance Criteria\n${checkboxes}\n\n## Verification\n- [ ] Test`,
      labels: ['type:task', 'effort:s'],
    });
    assert.equal(byCriteria.length, 1);
    assert.equal(byCriteria[0]?.code, 'TASK_EXCEEDS_SOFT_CAP');
  });

  it('emits TASK_SHOULD_BE_EPIC on non-epic issues exceeding Epic points, repos, or multi-phase thresholds', () => {
    const byPoints = evaluateTaskSoftCap({
      repo: 'bbcawodu/portfolio',
      title: 'feat: huge effort',
      body: '## Summary\nBig',
      labels: ['type:story', 'effort:xl'],
    });
    assert.equal(byPoints.length, 1);
    assert.equal(byPoints[0]?.code, 'TASK_SHOULD_BE_EPIC');

    const byPhases = evaluateTaskSoftCap(
      {
        repo: 'bbcawodu/portfolio',
        title: 'feat: phased rollout',
        body: '## Summary\n### Phase 1: Schema\n### Phase 2: UI',
        labels: ['type:task'],
      },
      { mode: 'enforce' },
    );
    assert.equal(byPhases.length, 1);
    assert.equal(byPhases[0]?.code, 'TASK_SHOULD_BE_EPIC');
    assert.equal(byPhases[0]?.severity, 'error');

    const byRepos = evaluateTaskSoftCap({
      repo: 'bbcawodu/portfolio',
      title: 'chore: 5 repos',
      body: '',
      labels: ['type:task'],
      repoCount: 5,
    });
    assert.equal(byRepos[0]?.code, 'TASK_SHOULD_BE_EPIC');
  });

  it('bypasses cleanly for mode=off, type:story (Story cap), type:epic (with or without children), and valid Indivisible Rationale', () => {
    assert.deepEqual(
      evaluateTaskSoftCap(
        {
          repo: 'bbcawodu/portfolio',
          title: 'big',
          body: '',
          labels: ['type:task'],
          boardFields: { effortPoints: 8 },
        },
        { mode: 'off' },
      ),
      [],
    );

    assert.deepEqual(
      evaluateTaskSoftCap({
        repo: 'bbcawodu/portfolio',
        title: 'story',
        body: '',
        labels: ['type:story'],
        boardFields: { effortPoints: 5 },
        acceptanceCriteriaCount: 12,
      }),
      [],
    );

    assert.deepEqual(
      evaluateTaskSoftCap({
        repo: 'bbcawodu/portfolio',
        title: 'epic',
        body: 'Phase 1 and Phase 2',
        labels: ['type:epic'],
        boardFields: { effortPoints: 13 },
        repoCount: 6,
        childIssueCount: 3,
      }),
      [],
    );

    assert.deepEqual(
      evaluateTaskSoftCap({
        repo: 'bbcawodu/portfolio',
        title: 'atomic protocol migration',
        body: '## Summary\nSingle PR\n\n## Indivisible Rationale\n- Reason: Atomic ABI change cannot split.\n- Owner: @bbcawodu',
        labels: ['type:task'],
        boardFields: { effortPoints: 8 },
        phaseCount: 2,
      }),
      [],
    );

    const missingOwner = evaluateTaskSoftCap({
      repo: 'bbcawodu/portfolio',
      title: 'missing owner',
      body: '## Indivisible Rationale\nCannot split without breaking build.',
      labels: ['type:task'],
      boardFields: { effortPoints: 5 },
    });
    assert.equal(missingOwner[0]?.code, 'TASK_EXCEEDS_SOFT_CAP');
  });

  it('evaluates rolling 30-day PR sizing calibration and emits TASK_SIZING_CALIBRATION_DRIFT above maxRate', () => {
    const ref = '2026-12-28T00:00:00Z';
    const healthy = evaluateTaskSizingCalibration(
      [
        {
          prNumber: 1,
          issueType: 'task',
          diffLines: 200,
          mergedAt: '2026-12-20T00:00:00Z',
        },
        {
          prNumber: 2,
          issueType: 'task',
          diffLines: 800,
          mergedAt: '2026-12-21T00:00:00Z',
        },
        {
          prNumber: 3,
          issueType: 'task',
          diffLines: 300,
          mergedAt: '2026-12-22T00:00:00Z',
        },
        {
          prNumber: 4,
          issueType: 'task',
          diffLines: 400,
          mergedAt: '2026-12-23T00:00:00Z',
        },
        {
          prNumber: 5,
          issueType: 'task',
          diffLines: 150,
          mergedAt: '2026-12-24T00:00:00Z',
        },
        {
          prNumber: 6,
          issueType: 'task',
          diffLines: 1200,
          mergedAt: '2026-10-01T00:00:00Z',
        },
      ],
      0.2,
      ref,
    );
    assert.equal(healthy.ok, true);
    assert.equal(healthy.totalCount, 5);
    assert.equal(healthy.oversizedCount, 1);
    assert.equal(healthy.rate, 0.2);
    assert.deepEqual(healthy.findings, []);

    const drifted = evaluateTaskSizingCalibration(
      [
        {
          prNumber: 10,
          labels: ['type:task'],
          diffLines: 751,
          mergedAt: '2026-12-25T00:00:00Z',
        },
        {
          prNumber: 11,
          labels: ['type:task', 'chore:large-diff-approved'],
          diffLines: 400,
          mergedAt: '2026-12-26T00:00:00Z',
        },
        {
          prNumber: 12,
          labels: ['type:task'],
          diffLines: 120,
          mergedAt: '2026-12-27T00:00:00Z',
        },
        {
          prNumber: 13,
          labels: ['type:story'],
          diffLines: 1500,
          mergedAt: '2026-12-27T00:00:00Z',
        },
      ],
      0.2,
      ref,
    );
    assert.equal(drifted.ok, false);
    assert.equal(drifted.totalCount, 3);
    assert.equal(drifted.oversizedCount, 2);
    assert.equal(drifted.findings[0]?.code, 'TASK_SIZING_CALIBRATION_DRIFT');
  });

  it('exposes frozen TICKET_TYPE_LABEL enum and isTicketTypeLabel guard', () => {
    assert.equal(Object.isFrozen(TICKET_TYPE_LABEL), true);
    assert.equal(isTicketTypeLabel(TICKET_TYPE_LABEL.EPIC), true);
    assert.equal(isTicketTypeLabel(TICKET_TYPE_LABEL.STORY), true);
    assert.equal(isTicketTypeLabel(TICKET_TYPE_LABEL.TASK), true);
    assert.equal(isTicketTypeLabel(TICKET_TYPE_LABEL.BUG), true);
    assert.equal(isTicketTypeLabel('type:unknown'), false);
    assert.equal(isTicketTypeLabel(42), false);
  });
});
