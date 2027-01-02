import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  defaultAttributionCheck,
  defaultSecretPrivacyScan,
  defaultStagedLintCheck,
} from '../hookDimensions.ts';

describe('hookDimensions', () => {
  it('runs privacy, staged-lint, and attribution dimension checks', () => {
    const privacy = defaultSecretPrivacyScan({
      kind: 'pre-commit',
      rootDir: '/tmp',
      stagedFiles: [],
      diffText: 'clean diff',
    });
    assert.equal(privacy.ok, true);

    const staged = defaultStagedLintCheck({
      kind: 'pre-commit',
      rootDir: '/tmp/repo',
      stagedFiles: ['../outside.ts'],
    });
    assert.equal(staged.ok, false);

    const attr = defaultAttributionCheck({
      kind: 'pre-push',
      rootDir: '/tmp',
      stagedFiles: [],
      commitMessage: 'chore: clean message',
    });
    assert.equal(attr.ok, true);
  });
});
