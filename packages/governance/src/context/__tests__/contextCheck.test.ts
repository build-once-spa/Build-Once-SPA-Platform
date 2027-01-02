import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { DEFAULT_AI_CONTEXT_CONFIG } from '#config/defaults/governanceDefaults.ts';
import { FALLBACK_RFC_MANIFEST } from '#rfc/rfcFallbackManifest.ts';
import { checkContext } from '../contextCheck.ts';
import { syncContext } from '../contextSync.ts';

describe('checkContext', () => {
  it('returns source-missing when .ai/core.md does not exist', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-ctx-chk-'));
    try {
      const res = await checkContext({
        rootDir: dir,
        settings: DEFAULT_AI_CONTEXT_CONFIG,
        rfcScoreRef: 'v2.48',
      });
      assert.equal(res.ok, false);
      assert.equal(res.findings[0]?.code, 'source-missing');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('passes after syncContext and flags drift or budget overflow', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-ctx-chk2-'));
    try {
      fs.mkdirSync(path.join(dir, '.ai'), { recursive: true });
      fs.writeFileSync(path.join(dir, '.ai/core.md'), '# Core\nKeep safe.\n');
      const loadManifest = async () => ({
        manifest: { ...FALLBACK_RFC_MANIFEST, version: 'v2.48' },
        source: 'mock',
        sourceMode: 'local' as const,
      });

      await syncContext({
        rootDir: dir,
        settings: DEFAULT_AI_CONTEXT_CONFIG,
        rfcScoreRef: 'v2.48',
        dryRun: false,
        loadManifest,
      });
      const okRes = await checkContext({
        rootDir: dir,
        settings: DEFAULT_AI_CONTEXT_CONFIG,
        rfcScoreRef: 'v2.48',
        loadManifest,
      });
      assert.equal(okRes.ok, true);

      fs.writeFileSync(path.join(dir, 'AGENTS.md'), 'drifted content');
      const driftRes = await checkContext({
        rootDir: dir,
        settings: DEFAULT_AI_CONTEXT_CONFIG,
        rfcScoreRef: 'v2.48',
        loadManifest,
      });
      assert.equal(driftRes.ok, false);
      assert.ok(driftRes.findings.some((f) => f.code === 'adapter-drift'));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
