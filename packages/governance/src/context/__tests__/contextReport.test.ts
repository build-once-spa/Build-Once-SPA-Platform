import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { DEFAULT_AI_CONTEXT_CONFIG } from '#config/defaults/governanceDefaults.ts';
import { buildContextReport, formatContextReport } from '../contextReport.ts';

describe('contextReport', () => {
  it('computes per-layer byte and token estimates and formats plain text report', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-ctx-rep-'));
    try {
      fs.mkdirSync(path.join(dir, '.ai'), { recursive: true });
      fs.writeFileSync(path.join(dir, '.ai/handoff.md'), '# Handoff\nstate');

      const report = buildContextReport(
        dir,
        DEFAULT_AI_CONTEXT_CONFIG,
        {
          core: 'core text',
          modules: [{ name: 'm', description: 'd', body: 'module body' }],
          environment: [{ text: 'env fact', verifiedAt: '2026-12-20' }],
        },
        1024,
      );
      assert.equal(report.l0Bytes, 1024);
      assert.equal(report.rows.length, 5);
      assert.equal(report.rows[4]?.loaded, 'never-in-L0');

      const text = formatContextReport(report);
      assert.match(text, /Always-loaded L0 total: 1024 B of 16384 B budget \(6%\)/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
