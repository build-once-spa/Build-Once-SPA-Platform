import assert from 'node:assert/strict';
import os from 'node:os';
import { describe, it } from 'node:test';
import { detectEscapedNewlinesInPrBody } from '../escapedNewlineCheck.ts';
import { evaluateChangeset } from '#pr/prGate.ts';

const VALID_BODY = [
  'Closes #42',
  '## Overview\nAdds escaped newline gate.',
  '## Description\nDetails here.',
  '## Testing Instructions\nRan npm test.',
  '## Operational Readiness Checklist',
  '- [ ] **Compatibility & Rollback:** Additive change.',
  '- [ ] **Monitoring & Verification:** Tests pass.',
  '- [ ] **Safety & Privacy:** No secrets.',
].join('\n\n');

describe('detectEscapedNewlinesInPrBody', () => {
  it('fails closed when PR body contains literal escaped newlines', () => {
    const findings = detectEscapedNewlinesInPrBody('## Overview\\nBroken formatting');
    assert.equal(findings.length, 1);
    assert.equal(findings[0]?.code, 'ESCAPED_NEWLINE_IN_PR_BODY');
    assert.equal(findings[0]?.severity, 'error');
    assert.match(findings[0]?.message ?? '', /gh pr create --body-file/);
    assert.match(findings[0]?.message ?? '', /gh pr edit --body-file/);

    const report = evaluateChangeset({
      title: 'feat(governance): test escaped newline gate',
      body: `${VALID_BODY}\\nTrailing escaped newline`,
      changedFiles: [{ path: 'packages/governance/src/a.ts', additions: 2, deletions: 0 }],
    });

    assert.equal(report.ok, false);
    assert.ok(
      report.findings.some((f) => f.code === 'ESCAPED_NEWLINE_IN_PR_BODY' && f.severity === 'error'),
    );
  });

  it('allows literal \\n inside inline backtick spans and fenced code blocks', () => {
    const body = [
      VALID_BODY,
      'Inline code example: `\\n` and `` `\\n` ``.',
      '```ts',
      'const example = "line1\\nline2";',
      '```',
    ].join('\n\n');

    assert.deepEqual(detectEscapedNewlinesInPrBody(body), []);

    const report = evaluateChangeset({
      rootDir: os.tmpdir(),
      title: 'feat(governance): allow code spans with escaped newlines',
      body,
      changedFiles: [{ path: 'packages/governance/src/a.ts', additions: 2, deletions: 0 }],
    });

    assert.equal(report.ok, true);
    assert.equal(
      report.findings.some((f) => f.code === 'ESCAPED_NEWLINE_IN_PR_BODY'),
      false,
    );
  });

  it('passes normal multi-line Markdown without literal escaped newlines', () => {
    assert.deepEqual(detectEscapedNewlinesInPrBody(VALID_BODY), []);

    const report = evaluateChangeset({
      rootDir: os.tmpdir(),
      title: 'feat(governance): normal multiline markdown',
      body: VALID_BODY,
      changedFiles: [{ path: 'packages/governance/src/a.ts', additions: 2, deletions: 0 }],
    });

    assert.equal(report.ok, true);
  });
});
