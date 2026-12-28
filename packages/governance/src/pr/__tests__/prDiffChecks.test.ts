import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_PR_POLICY } from '#config/defaults/changesetDefaults.ts';
import type { ChangesetFinding } from '#changeset/types.ts';
import { checkChangedFiles, checkConventionalTitle } from '../prDiffChecks.ts';

describe('prDiffChecks', () => {
  it('validates conventional titles with optional or required scope', () => {
    assert.equal(checkConventionalTitle('feat(cli): add flag', DEFAULT_PR_POLICY.conventionalTitle), null);
    assert.equal(
      checkConventionalTitle('bad title', DEFAULT_PR_POLICY.conventionalTitle)?.code,
      'INVALID_CONVENTIONAL_TITLE',
    );
    assert.equal(
      checkConventionalTitle('feat: no scope', { ...DEFAULT_PR_POLICY.conventionalTitle, requireScope: true })?.code,
      'INVALID_CONVENTIONAL_TITLE',
    );
  });

  it('flags forbidden files, forbidden patch content, and diff budget ceilings with exempt label downgrade', () => {
    const findings: ChangesetFinding[] = [];
    const res = checkChangedFiles(
      [
        { path: '.env.production', additions: 1, deletions: 0 },
        { path: 'src/a.ts', additions: 800, deletions: 0, patch: '+const k = "AKIA1234567890ABCDEF";\n' },
        { path: 'package-lock.json', additions: 5000, deletions: 0 },
      ],
      ['chore:large-diff-approved'],
      DEFAULT_PR_POLICY,
      findings,
    );

    assert.equal(res.countedLines, 801);
    assert.ok(findings.some((f) => f.code === 'FORBIDDEN_FILE'));
    assert.ok(findings.some((f) => f.code === 'FORBIDDEN_CONTENT'));
    assert.ok(findings.some((f) => f.code === 'DIFF_SIZE_WARN' && f.severity === 'warn'));
  });
});
