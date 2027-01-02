import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { formatCheckpointBlock, formatRunningPrelude } from '../progressContract.ts';
import { validateVisibleWorkLog } from '../workLogValidator.ts';

describe('agentic observability workLogValidator (#282 regressions)', () => {
  it('accepts a valid prelude + checkpoint with flush-left PR URL', () => {
    const prUrl = 'https://github.com/org/repo/pull/282';
    const message = [
      formatRunningPrelude({
        running: 'Publishing observability fix',
        why: 'Enforce #176 and #282 contracts',
        next: 'Await review',
      }),
      '',
      formatCheckpointBlock({
        schemaVersion: '1.0',
        index: 1,
        running: 'Ran verification suite',
        why: 'Confirm zero regressions',
        resultEvidence: 'unit tests + lint passed',
        next: 'Review PR link below',
        links: [prUrl],
      }),
    ].join('\n');

    const res = validateVisibleWorkLog(message, {
      requireRunningPrelude: true,
      requireCheckpoint: true,
      expectedPrUrls: [prUrl],
    });
    assert.equal(res.schemaVersion, '1.0');
    assert.equal(res.ok, true);
    assert.deepEqual(res.violations, []);
  });

  it('regression #282a: flags missing PR URL or PR URL hidden inside table/list instead of flush-left', () => {
    const prUrl = 'https://github.com/org/repo/pull/282';
    const omitted = validateVisibleWorkLog('PR created and ready for review.', {
      expectedPrUrls: [prUrl],
    });
    assert.equal(omitted.ok, false);
    assert.equal(omitted.violations[0]?.code, 'MISSING_PR_URL');

    const hiddenInBullet = validateVisibleWorkLog(`Summary:\n- PR: ${prUrl}`, {
      expectedPrUrls: [prUrl],
    });
    assert.equal(hiddenInBullet.ok, false);
    assert.equal(hiddenInBullet.violations[0]?.code, 'PR_URL_NOT_FLUSH_LEFT');
    assert.equal(hiddenInBullet.violations[0]?.line, 2);
  });

  it('regression #282b: catches broken/partial checkpoint blocks caused by interruption', () => {
    const interrupted = [
      '---',
      '### Checkpoint #1',
      '**Running:** Running tests',
      '**Why:** Checking regression',
    ].join('\n');
    const res = validateVisibleWorkLog(interrupted, { requireCheckpoint: true });
    assert.equal(res.ok, false);
    const messages = res.violations.map((v) => v.message).join(' | ');
    assert.equal(res.violations.every((v) => v.code === 'BROKEN_CHECKPOINT_FORMAT'), true);
    assert.match(messages, /closing "---" delimiter/);
    assert.match(messages, /\*\*Result\/evidence:\*\*/);
    assert.match(messages, /\*\*Next:\*\*/);

    const missingOpeningDelimiter = [
      '### Checkpoint #1',
      '**Running:** Step',
      '**Why:** Reason',
      '**Result/evidence:** Done',
      '**Next:** Next',
      '---',
    ].join('\n');
    const res2 = validateVisibleWorkLog(missingOpeningDelimiter);
    assert.equal(res2.ok, false);
    assert.equal(res2.violations[0]?.code, 'BROKEN_CHECKPOINT_FORMAT');
    assert.equal(res2.violations[0]?.line, 1);

    const noCheckpoint = validateVisibleWorkLog('Plain update without checkpoint.', { requireCheckpoint: true });
    assert.equal(noCheckpoint.ok, false);
    assert.equal(noCheckpoint.violations[0]?.code, 'MISSING_CHECKPOINT');
  });

  it('regression #282c: flags URLs, shell commands, and tokens inside tables, blockquotes, and code boxes', () => {
    const badContainers = [
      '| Item | Value |',
      '| --- | --- |',
      '| Link | https://github.com/org/repo/pull/99 |',
      '> Run `git status` before commit',
      '```bash',
      'npm test',
      '```',
      '> Authorization: Bearer supersecret_token_value_1234',
    ].join('\n');

    const res = validateVisibleWorkLog(badContainers);
    assert.equal(res.ok, false);
    const codes = res.violations.map((v) => v.code);
    assert.equal(codes.includes('URL_IN_CONTAINER'), true);
    assert.equal(codes.includes('COMMAND_IN_CONTAINER'), true);
    assert.equal(codes.includes('TOKEN_IN_CONTAINER'), true);
  });

  it('flags missing or misordered running prelude when requireRunningPrelude is true', () => {
    const missing = validateVisibleWorkLog('**Running:** Only running line', {
      requireRunningPrelude: true,
    });
    assert.equal(missing.ok, false);
    assert.equal(missing.violations[0]?.code, 'MISSING_RUNNING_PRELUDE');
  });

  it('regression #282d: detects inline heredocs and missing clickable file:// script provenance links in **Running:**', () => {
    const heredocPrelude = [
      "**Running:** python3 - <<'PY' inline check",
      '**Why:** Quick check',
      '**Next:** Report',
    ].join('\n');
    const heredocRes = validateVisibleWorkLog(heredocPrelude, { requireRunningPrelude: true });
    assert.equal(heredocRes.ok, false);
    assert.ok(heredocRes.violations.some((v) => v.code === 'INLINE_HEREDOC_IN_RUNNING'));

    const missingLink = [
      '---',
      '### Checkpoint #1',
      '**Running:** python3 /tmp/audit_repo.py',
      '**Why:** Verify inventory',
      '**Result/evidence:** Passed',
      '**Next:** Commit',
      '---',
    ].join('\n');
    const missingLinkRes = validateVisibleWorkLog(missingLink, { requireCheckpoint: true });
    assert.equal(missingLinkRes.ok, false);
    assert.ok(missingLinkRes.violations.some((v) => v.code === 'MISSING_SCRIPT_PROVENANCE_LINK'));

    const withProvenanceLink = [
      '---',
      '### Checkpoint #1',
      '**Running:** [audit_repo.py](file:///tmp/audit_repo.py) inventory audit',
      '**Why:** Verify inventory',
      '**Result/evidence:** Passed',
      '**Next:** Commit',
      '---',
    ].join('\n');
    const okRes = validateVisibleWorkLog(withProvenanceLink, { requireCheckpoint: true });
    assert.equal(okRes.ok, true);
  });

  it('supports mode: adaptive to exempt short single-turn responses and native checklists while enforcing multi-step checkpoints', () => {
    const shortReply = 'All unit tests pass (12/12).';
    assert.equal(validateVisibleWorkLog(shortReply, { mode: 'strict', requireCheckpoint: true }).ok, false);
    assert.equal(validateVisibleWorkLog(shortReply, {
      mode: 'adaptive',
      requireCheckpoint: true,
      requireRunningPrelude: true,
    }).ok, true);

    const nativeChecklist = [
      'Progress checklist:',
      '- [x] Read config',
      '- [x] Update validator',
      '- [ ] Run CI',
    ].join('\n');
    assert.equal(validateVisibleWorkLog(nativeChecklist, { mode: 'adaptive', requireCheckpoint: true }).ok, true);

    const brokenCheckpointInAdaptive = [
      '---',
      '### Checkpoint #1',
      '**Running:** Step 1',
    ].join('\n');
    const brokenRes = validateVisibleWorkLog(brokenCheckpointInAdaptive, { mode: 'adaptive', requireCheckpoint: true });
    assert.equal(brokenRes.ok, false);
    assert.ok(brokenRes.violations.some((v) => v.code === 'BROKEN_CHECKPOINT_FORMAT'));
  });
});
