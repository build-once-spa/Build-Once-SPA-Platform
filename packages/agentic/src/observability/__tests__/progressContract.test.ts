import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ProgressContractError,
  formatCheckpointBlock,
  formatRunningPrelude,
} from '../progressContract.ts';

describe('agentic observability progressContract (#176)', () => {
  it('formats exact **Running:** / **Why:** / **Next:** prelude and validates non-empty fields', () => {
    const out = formatRunningPrelude({
      running: ' Running targeted observability tests ',
      why: 'Verify progress contract before PR handoff',
      next: 'Run governance lint across agentic package',
    });
    assert.equal(
      out,
      [
        '**Running:** Running targeted observability tests',
        '**Why:** Verify progress contract before PR handoff',
        '**Next:** Run governance lint across agentic package',
      ].join('\n'),
    );

    assert.throws(
      () => formatRunningPrelude({ running: '   ', why: 'valid', next: 'valid' }),
      (err: unknown) => err instanceof ProgressContractError,
    );
    assert.throws(
      () => formatRunningPrelude({ running: 'line1\nline2', why: 'valid', next: 'valid' }),
      (err: unknown) => err instanceof ProgressContractError,
    );
  });

  it('formats --- delimited ### Checkpoint #N blocks with optional flush-left links', () => {
    const block = formatCheckpointBlock({
      schemaVersion: '1.0',
      index: 2,
      running: 'Validating work-log output',
      why: 'Prevent omitted PR links (#282)',
      resultEvidence: '12/12 unit tests passed',
      next: 'Open PR for review',
      links: [
        'https://github.com/org/repo/pull/282',
        '[progressContract.ts](file:///repo/progressContract.ts)',
      ],
    });

    assert.equal(
      block,
      [
        '---',
        '### Checkpoint #2',
        '**Running:** Validating work-log output',
        '**Why:** Prevent omitted PR links (#282)',
        '**Result/evidence:** 12/12 unit tests passed',
        '**Next:** Open PR for review',
        'https://github.com/org/repo/pull/282',
        '[progressContract.ts](file:///repo/progressContract.ts)',
        '---',
      ].join('\n'),
    );

    assert.throws(
      () => formatCheckpointBlock({
        schemaVersion: '1.0',
        index: 0,
        running: 'step',
        why: 'reason',
        resultEvidence: 'ok',
        next: 'done',
      }),
      (err: unknown) => err instanceof ProgressContractError,
    );
    assert.throws(
      () => formatCheckpointBlock({
        schemaVersion: '1.0',
        index: 1,
        running: 'step',
        why: 'reason',
        resultEvidence: 'ok',
        next: 'done',
        links: ['> https://github.com/org/repo/pull/1'],
      }),
      (err: unknown) => err instanceof ProgressContractError,
    );
  });
});
