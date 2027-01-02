import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { DEFAULT_AI_CONTEXT_CONFIG } from '#config/defaults/governanceDefaults.ts';
import { compactHandoffLedger } from '../contextHandoffCompact.ts';

describe('compactHandoffLedger', () => {
  it('returns compacted=false when ledger is missing or within maxBytes', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'handoff-compact-'));
    try {
      const settings = { ...DEFAULT_AI_CONTEXT_CONFIG, handoff: { ...DEFAULT_AI_CONTEXT_CONFIG.handoff, path: 'HANDOFF.md' } };
      assert.equal(compactHandoffLedger({ rootDir: dir, settings }).compacted, false);

      fs.writeFileSync(path.join(dir, 'HANDOFF.md'), '# Handoff ledger\n\n## In-flight work\n\n- short\n');
      assert.equal(compactHandoffLedger({ rootDir: dir, settings }).compacted, false);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('archives older entries to HANDOFF.archive.md and bounds active ledger <= maxBytes', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'handoff-compact-big-'));
    try {
      const settings = { ...DEFAULT_AI_CONTEXT_CONFIG, handoff: { ...DEFAULT_AI_CONTEXT_CONFIG.handoff, path: 'HANDOFF.md' } };
      const lines = Array.from({ length: 120 }, (_, i) => `- Checkpoint #${i + 1}: completed item ${'x'.repeat(80)}`);
      fs.writeFileSync(path.join(dir, 'HANDOFF.md'), `# Handoff ledger\n\n## Decisions made\n\n${lines.join('\n')}\n`);

      const res = compactHandoffLedger({
        rootDir: dir,
        settings,
        maxBytes: 2048,
        now: new Date('2026-12-29T00:00:00Z'),
      });
      assert.equal(res.compacted, true);
      assert.ok(res.activeBytes <= 2048, `expected <= 2048 B, got ${res.activeBytes}`);
      assert.ok(res.archivedCount > 0);
      assert.equal(fs.existsSync(path.join(dir, 'HANDOFF.archive.md')), true);
      assert.match(fs.readFileSync(path.join(dir, 'HANDOFF.archive.md'), 'utf8'), /Checkpoint #1:/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
