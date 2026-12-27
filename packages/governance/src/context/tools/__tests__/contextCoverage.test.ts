import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { evaluateContextCoverage, formatContextCoverageReport } from '../contextCoverage.ts';

describe('contextCoverage', () => {
  it('verifies archive bullet leads, core indexing, tasks headings, and provenance rows', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-ctx-cov-'));
    try {
      fs.mkdirSync(path.join(dir, 'modules'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'archive.md'), '- **Strict typing invariant** MUST never use any.\n');
      fs.writeFileSync(path.join(dir, 'core.md'), 'Strict typing invariant\n');
      fs.writeFileSync(path.join(dir, 'modules/ts.md'), 'Strict typing invariant must never use any.\n');
      fs.writeFileSync(path.join(dir, 'TASKS.md'), '## Release Checklist\n');
      fs.writeFileSync(path.join(dir, 'headings.txt'), '# Release Checklist\n');
      fs.writeFileSync(path.join(dir, 'HANDOFF.md'), '| item | covered → modules/ts.md#Strict typing |\n');

      const okReport = evaluateContextCoverage(dir, {
        sourceDirs: ['modules'],
        sourceExtensions: ['.md'],
        archives: [{ name: 'arch', file: 'archive.md', coreFile: 'core.md' }],
        tasks: { file: 'TASKS.md', headingsFile: 'headings.txt' },
        provenance: { file: 'HANDOFF.md', externalPrefixes: [] },
      });
      assert.equal(okReport.ok, true);
      assert.match(formatContextCoverageReport(okReport), /missing=0/);

      fs.writeFileSync(path.join(dir, 'archive.md'), '- **Uncovered rule** missing everywhere.\n');
      const failReport = evaluateContextCoverage(dir, {
        sourceDirs: ['modules'],
        sourceExtensions: ['.md'],
        archives: [{ name: 'arch', file: 'archive.md', coreFile: 'core.md' }],
      });
      assert.equal(failReport.ok, false);
      assert.ok(failReport.missing >= 1);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
