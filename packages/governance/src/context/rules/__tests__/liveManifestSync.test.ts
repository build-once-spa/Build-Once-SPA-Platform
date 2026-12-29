import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { DEFAULT_GOVERNANCE_CONFIG } from '#config/defaults/governanceDefaults.ts';
import { loadExtendedContextSources } from '#context/contextSource.ts';
import { syncContext } from '#context/contextSync.ts';
import type { RfcManifest } from '#rfc/types/score.ts';
import { compileRuleRegistryFromManifest, resolveLiveManifestForSync } from '../liveManifestSync.ts';

const SAMPLE_MANIFEST: RfcManifest = {
  schemaVersion: '1.0',
  version: 'v2.61',
  name: 'engineering-rfcs',
  defaultThresholds: { failUnder: 85, warnUnder: 95, failOnMust: true },
  rules: [
    {
      id: 'RFC-001-NO-ANY',
      rfc: 'RFC-001',
      section: '5.1',
      title: 'Disallow explicit any',
      docUrl: 'https://example.invalid/rfc-001',
      tier: 'MUST',
      weight: 10,
      appliesTo: ['**/*.ts'],
      engine: 'ast',
      astRule: 'no-any',
      why: 'Strict types catch defects.',
      fixSuggestion: 'Use unknown or explicit types.',
    },
  ],
};

describe('liveManifestSync', () => {
  it('compiles manifest rules into an org-scoped ContextRuleRegistry', () => {
    const registry = compileRuleRegistryFromManifest(SAMPLE_MANIFEST);
    assert.equal(registry.version, 'v2.61');
    assert.equal(registry.rules.length, 1);
    assert.equal(registry.rules[0]?.id, 'RFC-001-NO-ANY');
    assert.equal(registry.rules[0]?.scope, 'global');
  });

  it('syncs pinned manifest rules into generated adapters and falls back cleanly offline', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'live-manifest-sync-'));
    try {
      fs.mkdirSync(path.join(tmp, '.ai', 'modules'), { recursive: true });
      fs.writeFileSync(path.join(tmp, '.ai', 'core.md'), '# Core\n\nBaseline.\n');
      const settings = {
        ...DEFAULT_GOVERNANCE_CONFIG.aiContext,
        rfc: { ...DEFAULT_GOVERNANCE_CONFIG.aiContext.rfc, ref: 'v2.61', liveManifestSync: true },
        rules: { ...DEFAULT_GOVERNANCE_CONFIG.aiContext.rules, digest: { enabled: true, verbatimIds: [] } },
        targets: [{ kind: 'agents-md' as const, path: 'AGENTS.md' }],
      };

      const synced = await syncContext({
        rootDir: tmp,
        settings,
        rfcScoreRef: 'v2.61',
        dryRun: false,
        loadManifest: async () => ({
          manifest: SAMPLE_MANIFEST,
          source: 'mock://v2.61/rules/rfc-manifest.json',
          sourceMode: 'remote',
        }),
      });

      assert.equal(synced.sourceMissing, false);
      assert.equal(synced.entries[0]?.status, 'created');
      const agentsMd = fs.readFileSync(path.join(tmp, 'AGENTS.md'), 'utf8');
      assert.ok(agentsMd.includes('RFC-001-NO-ANY'));
      assert.ok(agentsMd.includes('manifest=v2.61'));

      const sources = loadExtendedContextSources(tmp, settings).sources;
      assert.ok(sources);
      const offline = await resolveLiveManifestForSync({
        rootDir: tmp,
        settings,
        rfcScoreRef: 'v2.61',
        sources,
        loadManifest: async () => ({
          manifest: { ...SAMPLE_MANIFEST, version: 'v2.49' },
          source: 'fallback(mock)',
          sourceMode: 'fallback',
        }),
      });

      assert.equal(offline.sourceMode, 'fallback');
      assert.equal(offline.diagnostics[0]?.code, 'pin-stale');
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
