import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_PR_POLICY } from '#config/defaults/changesetDefaults.ts';
import { evaluateChangeset } from '#pr/prGate.ts';

const VALID_BODY = [
  'Closes #715',
  '## Overview\nok',
  '## Description\nok',
  '## Testing Instructions\nok',
  '## Operational Readiness Checklist\n- Compatibility & Rollback: ok\n- Monitoring & Verification: ok\n- Safety & Privacy: ok',
].join('\n\n');

describe('checkEscapeHatchAdditions (check-changeset)', () => {
  it('fails closed when allowedCastFiles or allowedDirs are added without justification', () => {
    const report = evaluateChangeset({
      title: 'feat(lint): add config',
      body: VALID_BODY,
      changedFiles: [{
        path: 'build-once-spa.config.ts',
        additions: 1,
        deletions: 1,
        patch: '@@ -40,1 +40,1 @@\n-allowedCastFiles: [\'a.ts\'],\n+allowedCastFiles: [\'a.ts\', \'b.ts\'],',
      }],
    }, { ...DEFAULT_PR_POLICY, ticketPolicy: { ...DEFAULT_PR_POLICY.ticketPolicy, mode: 'error' } });

    assert.equal(report.ok, false);
    assert.ok(report.findings.some((f) => f.code === 'UNJUSTIFIED_ESCAPE_HATCH' && f.severity === 'error'));
  });

  it('passes when Escape Hatch Justification note or section is present', () => {
    const withNote = evaluateChangeset({
      title: 'feat(lint): add config',
      body: `${VALID_BODY}\n\nEscape Hatch Justification: Temporary adapter boundary until upstream types ship.`,
      changedFiles: [{
        path: 'build-once-spa.config.ts',
        additions: 1,
        deletions: 1,
        patch: '@@ -46,1 +46,1 @@\n-allowedDirs: [\'packages/a\'],\n+allowedDirs: [\'packages/a\', \'packages/b\'],',
      }],
    });
    assert.equal(withNote.findings.some((f) => f.code === 'UNJUSTIFIED_ESCAPE_HATCH'), false);

    const withSection = evaluateChangeset({
      title: 'feat(lint): add config',
      body: `${VALID_BODY}\n\n## Escape Hatch Justification\nRequired for legacy shim.`,
      changedFiles: [{
        path: 'build-once-spa.config.ts',
        additions: 1,
        deletions: 1,
        patch: '@@ -40,1 +40,1 @@\n-allowedCastFiles: [\'a.ts\'],\n+allowedCastFiles: [\'a.ts\', \'b.ts\'],',
      }],
    });
    assert.equal(withSection.findings.some((f) => f.code === 'UNJUSTIFIED_ESCAPE_HATCH'), false);
  });

  it('does not flag unrelated edits to build-once-spa.config.ts', () => {
    const report = evaluateChangeset({
      title: 'chore(lint): update warnUnder',
      body: VALID_BODY,
      changedFiles: [{
        path: 'build-once-spa.config.ts',
        additions: 1,
        deletions: 1,
        patch: '@@ -80,1 +80,1 @@\n-warnUnder: 95,\n+warnUnder: 96,',
      }],
    });
    assert.equal(report.findings.some((f) => f.code === 'UNJUSTIFIED_ESCAPE_HATCH'), false);
  });
});
