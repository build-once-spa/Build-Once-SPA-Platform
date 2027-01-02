import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_PR_POLICY } from '#config/defaults/changesetDefaults.ts';
import { evaluatePreviewTesting } from '../previewTestingCheck.ts';

describe('evaluatePreviewTesting', () => {
  const policy = { ...DEFAULT_PR_POLICY.previewTesting, mode: 'error' as const };

  it('requires live preview URL, Happy Path, and Sad Path when client files change', () => {
    const missing = evaluatePreviewTesting(
      { body: '## Testing Instructions\nSee http://localhost:3000', changedPaths: ['src/app.ts'] },
      policy,
    );
    assert.equal(missing.length, 1);
    assert.equal(missing[0]?.code, 'PREVIEW_TESTING_ERROR');

    const ok = evaluatePreviewTesting(
      {
        body: '## Testing Instructions\nPreview: https://pr-9.web.app/\n### Happy Path\n1. Load\n### Sad Path\n1. 404',
        changedPaths: ['src/app.ts'],
      },
      policy,
    );
    assert.deepEqual(ok, []);
  });

  it('respects bot authors, exempt labels, and No deployed preview lines', () => {
    assert.deepEqual(
      evaluatePreviewTesting({
        body: '## Testing Instructions\n',
        author: 'dependabot[bot]',
        changedPaths: ['src/app.ts'],
      }, policy),
      [],
    );
    assert.deepEqual(
      evaluatePreviewTesting({ body: '## Testing Instructions\nNo deployed preview: CLI-only\n', changedPaths: ['src/app.ts'] }, policy),
      [],
    );
  });
});
