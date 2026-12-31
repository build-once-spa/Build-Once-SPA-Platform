import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { createChangeSubmissionPort } from '../changeSubmissionPort.ts';

const VALID_BODY = [
  '## Overview',
  'Summary of changes. Closes #620',
  '## Description',
  'Detailed implementation.',
  '## Testing Instructions',
  'Run unit tests.',
  '## Operational Readiness Checklist',
  '- [x] Rollback: revert PR commit',
  '- [x] Compatibility: additive CLI flags only',
  '- [x] Monitoring: CLI exit codes and JSON reports',
  '- [x] Safety: fail-closed deterministic gates and publish safety',
].join('\n');

describe('ChangeSubmissionPort', () => {
  it('allows a valid conventional changeset with ticket ref, sections, and checklist', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'csp-'));
    try {
      const port = createChangeSubmissionPort();
      const res = await port.validateSubmission({
        rootDir: tmpDir,
        title: 'feat(governance): add pre-submit gate',
        body: VALID_BODY,
        changedFiles: [{ path: 'packages/governance/src/index.ts', additions: 10, deletions: 2 }],
      });
      assert.equal(res.ok, true);
      assert.deepEqual(res.errors, []);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('denies missing ticket ref, non-conventional title, missing checklist, and oversized diff', async () => {
    const port = createChangeSubmissionPort();
    const res = await port.validateSubmission({
      title: 'wip update',
      body: '## Overview\nNo ticket or checklist.',
      changedFiles: [{ path: 'packages/governance/src/foo.ts', additions: 800, deletions: 0 }],
    });
    assert.equal(res.ok, false);
    assert.ok(res.errors.length >= 3);
  });
});
