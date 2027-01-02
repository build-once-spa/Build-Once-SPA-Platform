import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { DEFAULT_AI_CONTEXT_CONFIG } from '#config/defaults/governanceDefaults.ts';
import { FALLBACK_RFC_MANIFEST } from '#rfc/rfcFallbackManifest.ts';
import { syncContext } from '../contextSync.ts';

describe('syncContext', () => {
  it('handles missing source, dryRun, created, unchanged, and updated transitions', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-ctx-sync-'));
    const loadManifest = async () => ({
      manifest: { ...FALLBACK_RFC_MANIFEST, version: 'v2.48' },
      source: 'mock',
      sourceMode: 'local' as const,
    });

    try {
      const missing = await syncContext({
        rootDir: dir,
        settings: DEFAULT_AI_CONTEXT_CONFIG,
        rfcScoreRef: 'v2.48',
        dryRun: false,
        loadManifest,
      });
      assert.equal(missing.sourceMissing, true);

      fs.mkdirSync(path.join(dir, '.ai'), { recursive: true });
      fs.writeFileSync(path.join(dir, '.ai/core.md'), '# Core\n');

      const dry = await syncContext({
        rootDir: dir,
        settings: DEFAULT_AI_CONTEXT_CONFIG,
        rfcScoreRef: 'v2.48',
        dryRun: true,
        loadManifest,
      });
      assert.equal(dry.entries[0]?.status, 'created');
      assert.equal(fs.existsSync(path.join(dir, 'AGENTS.md')), false);

      const created = await syncContext({
        rootDir: dir,
        settings: DEFAULT_AI_CONTEXT_CONFIG,
        rfcScoreRef: 'v2.48',
        dryRun: false,
        loadManifest,
      });
      assert.equal(created.entries[0]?.status, 'created');

      const unchanged = await syncContext({
        rootDir: dir,
        settings: DEFAULT_AI_CONTEXT_CONFIG,
        rfcScoreRef: 'v2.48',
        dryRun: false,
        loadManifest,
      });
      assert.equal(unchanged.entries[0]?.status, 'unchanged');

      fs.writeFileSync(path.join(dir, 'AGENTS.md'), '# Manual AGENTS.md\n');
      const refused = await syncContext({
        rootDir: dir,
        settings: DEFAULT_AI_CONTEXT_CONFIG,
        rfcScoreRef: 'v2.48',
        dryRun: false,
        loadManifest,
      });
      assert.ok(refused.findings.some((f) => f.code === 'manual-adapter-exists'));
      assert.equal(fs.readFileSync(path.join(dir, 'AGENTS.md'), 'utf8'), '# Manual AGENTS.md\n');

      const scaffolded = await syncContext({
        rootDir: dir,
        settings: DEFAULT_AI_CONTEXT_CONFIG,
        rfcScoreRef: 'v2.48',
        dryRun: false,
        scaffold: true,
        loadManifest,
      });
      assert.equal(scaffolded.findings.length, 0);
      assert.equal(scaffolded.entries[0]?.status, 'updated');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
