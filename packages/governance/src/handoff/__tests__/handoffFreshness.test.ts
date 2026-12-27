import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { checkHandoffFreshness } from '../handoffFreshness.ts';

function withTempDir(run: (dir: string) => void): void {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'handoff-freshness-'));
  try {
    run(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

describe('checkHandoffFreshness (RFC-006-HANDOFF-LEDGER)', () => {
  it('returns absent ok=true when HANDOFF.md does not exist', () => {
    withTempDir((dir) => {
      const report = checkHandoffFreshness({ rootDir: dir, now: new Date('2026-12-27T12:00:00Z') });
      assert.equal(report.ok, true);
      assert.equal(report.status, 'absent');
      assert.deepEqual(report.violations, []);
    });
  });

  it('passes for fresh Generated ISO and Updated timestamps within 48 hours', () => {
    withTempDir((dir) => {
      fs.writeFileSync(path.join(dir, 'HANDOFF.md'), '# Handoff\n\nGenerated 2026-12-27T06:00:00.000Z. Volatile.\n');
      const generatedReport = checkHandoffFreshness({ rootDir: dir, now: new Date('2026-12-27T12:00:00Z') });
      assert.equal(generatedReport.ok, true);
      assert.equal(generatedReport.status, 'fresh');
      assert.equal(generatedReport.ageHours, 6);
      assert.deepEqual(generatedReport.violations, []);

      fs.writeFileSync(path.join(dir, 'CUSTOM.md'), '# Ledger\nUpdated: 2026-12-26T12:00:00Z\n');
      const updatedReport = checkHandoffFreshness({
        rootDir: dir,
        handoffPath: 'CUSTOM.md',
        now: new Date('2026-12-27T12:00:00Z'),
      });
      assert.equal(updatedReport.ok, true);
      assert.equal(updatedReport.status, 'fresh');
      assert.equal(updatedReport.ageHours, 24);
    });
  });

  it('flags stale handoff ledgers exceeding 48 hours with RFC-006-HANDOFF-LEDGER', () => {
    withTempDir((dir) => {
      fs.writeFileSync(path.join(dir, 'HANDOFF.md'), '# Handoff\n\nGenerated 2026-12-25T10:00:00Z.\n');
      const report = checkHandoffFreshness({ rootDir: dir, now: new Date('2026-12-27T12:00:00Z') });
      assert.equal(report.ok, false);
      assert.equal(report.status, 'stale');
      assert.equal(report.violations.length, 1);
      assert.match(report.violations[0] ?? '', /^HANDOFF\.md:1:.*\(RFC-006-HANDOFF-LEDGER\)$/);
    });
  });

  it('flags missing or malformed timestamps in existing handoff ledgers', () => {
    withTempDir((dir) => {
      fs.writeFileSync(path.join(dir, 'HANDOFF.md'), '# Handoff\n\nNo timestamp recorded here.\n');
      const report = checkHandoffFreshness({ rootDir: dir, now: new Date('2026-12-27T12:00:00Z') });
      assert.equal(report.ok, false);
      assert.equal(report.status, 'missing-timestamp');
      assert.equal(report.violations.length, 1);
      assert.match(report.violations[0] ?? '', /^HANDOFF\.md:1:.*\(RFC-006-HANDOFF-LEDGER\)$/);
    });
  });
});
