import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { DEFAULT_GOVERNANCE_CONFIG } from '#config/defaults/governanceDefaults.ts';
import { checkContext } from '#context/contextCheck.ts';
import { loadExtendedContextSources } from '#context/contextSource.ts';
import { syncContext } from '#context/contextSync.ts';
import type { RfcManifest } from '#rfc/types/score.ts';
import { compileRuleRegistryFromManifest, findMissingManifestRfcRules, resolveLiveManifestForSync } from '../liveManifestSync.ts';

const rule = (id: string, rfc: string, title: string): RfcManifest['rules'][number] => ({
  id, rfc, section: '5.1', title, docUrl: 'https://example.invalid/rfc', tier: 'MUST', weight: 10,
  appliesTo: ['**/*.ts'], engine: 'ast', astRule: 'no-any', why: 'Strict types.', fixSuggestion: 'Fix.',
});

const SAMPLE_MANIFEST: RfcManifest = {
  schemaVersion: '1.0',
  version: 'v2.88',
  name: 'engineering-rfcs',
  defaultThresholds: { failUnder: 85, warnUnder: 95, failOnMust: true },
  rules: [
    rule('RFC-001-NO-ANY', 'RFC-001', 'Disallow explicit any'),
    rule('RFC-005-TRANSITIVE-SURFACE-IMPACT-AND-VISUAL-PROOF', 'RFC-005', 'Require transitive surface impact and visual proof'),
  ],
};

const setupWorkspace = () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'live-manifest-sync-'));
  fs.mkdirSync(path.join(tmp, '.ai', 'modules'), { recursive: true });
  fs.writeFileSync(path.join(tmp, '.ai', 'core.md'), '# Core\n\nBaseline.\n');
  const settings = {
    ...DEFAULT_GOVERNANCE_CONFIG.aiContext,
    rfc: { ...DEFAULT_GOVERNANCE_CONFIG.aiContext.rfc, ref: 'v2.88', liveManifestSync: true },
    rules: { ...DEFAULT_GOVERNANCE_CONFIG.aiContext.rules, digest: { enabled: true, verbatimIds: [] } },
    targets: [{ kind: 'agents-md' as const, path: 'AGENTS.md' }],
  };
  return { tmp, settings };
};

describe('liveManifestSync', () => {
  it('compiles active manifest rules and injects 100% of active RFC-* rules when online/local at matching ref', async () => {
    const registry = compileRuleRegistryFromManifest(SAMPLE_MANIFEST);
    assert.equal(registry.version, 'v2.88');
    assert.deepEqual(registry.rules.map((r) => r.id), ['RFC-001-NO-ANY', 'RFC-005-TRANSITIVE-SURFACE-IMPACT-AND-VISUAL-PROOF']);

    const { tmp, settings } = setupWorkspace();
    try {
      const loadManifest = async () => ({
        manifest: SAMPLE_MANIFEST,
        source: 'mock://v2.88/rules/rfc-manifest.json',
        sourceMode: 'remote' as const,
      });
      const synced = await syncContext({
        rootDir: tmp,
        settings,
        rfcScoreRef: 'v2.88',
        dryRun: false,
        loadManifest,
      });
      assert.equal(synced.ok, true);
      assert.equal(synced.entries[0]?.status, 'created');
      const agentsMd = fs.readFileSync(path.join(tmp, 'AGENTS.md'), 'utf8');
      assert.ok(agentsMd.includes('RFC-001-NO-ANY'));
      assert.ok(agentsMd.includes('RFC-005-TRANSITIVE-SURFACE-IMPACT-AND-VISUAL-PROOF'));
      assert.ok(agentsMd.includes('manifest=v2.88'));

      const checked = await checkContext({
        rootDir: tmp,
        settings,
        rfcScoreRef: 'v2.88',
        loadManifest,
      });
      assert.equal(checked.ok, true);
      assert.equal(checked.findings.length, 0);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('fails closed on mismatched offline fallback without forging the pin, and downgrades only with allowOfflineFallback', async () => {
    const { tmp, settings } = setupWorkspace();
    try {
      const loadFallback = async () => ({
        manifest: { ...SAMPLE_MANIFEST, version: 'v2.49' },
        source: 'fallback(mock)',
        sourceMode: 'fallback' as const,
      });

      const sources = loadExtendedContextSources(tmp, settings).sources;
      assert.ok(sources);
      const offline = await resolveLiveManifestForSync({
        rootDir: tmp,
        settings,
        rfcScoreRef: 'v2.88',
        sources,
        loadManifest: loadFallback,
      });
      assert.equal(offline.sourceMode, 'fallback');
      assert.equal(offline.pin.manifestVersion, 'v2.49');
      assert.equal(offline.diagnostics[0]?.code, 'pin-stale');
      assert.equal(offline.diagnostics[0]?.severity, 'error');

      const blockedSync = await syncContext({
        rootDir: tmp,
        settings,
        rfcScoreRef: 'v2.88',
        dryRun: false,
        loadManifest: loadFallback,
      });
      assert.equal(blockedSync.ok, false);
      assert.equal(fs.existsSync(path.join(tmp, 'AGENTS.md')), false);

      const allowedSync = await syncContext({
        rootDir: tmp,
        settings,
        rfcScoreRef: 'v2.88',
        dryRun: false,
        allowOfflineFallback: true,
        loadManifest: loadFallback,
      });
      assert.equal(allowedSync.ok, true);
      assert.equal(allowedSync.findings[0]?.code, 'pin-stale');
      assert.equal(allowedSync.findings[0]?.severity, 'warning');
      const agentsMd = fs.readFileSync(path.join(tmp, 'AGENTS.md'), 'utf8');
      assert.ok(agentsMd.includes('manifest=v2.49'));
      assert.equal(agentsMd.includes('manifest=v2.88'), false);

      const blockedCheck = await checkContext({
        rootDir: tmp,
        settings,
        rfcScoreRef: 'v2.88',
        loadManifest: loadFallback,
      });
      assert.equal(blockedCheck.ok, false);
      assert.ok(blockedCheck.findings.some((f) => f.code === 'pin-stale' && f.severity === 'error'));
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('catches any missing pinned RFC-* rule in the compiled registry/digest during context check', async () => {
    const partialRegistry = compileRuleRegistryFromManifest({ ...SAMPLE_MANIFEST, rules: SAMPLE_MANIFEST.rules.slice(0, 1) });
    const missing = findMissingManifestRfcRules(SAMPLE_MANIFEST, partialRegistry, '.ai');
    assert.equal(missing.length, 1);
    assert.equal(missing[0]?.code, 'rule-manifest-missing');
    assert.equal(missing[0]?.severity, 'error');
    assert.ok(missing[0]?.message.includes('RFC-005-TRANSITIVE-SURFACE-IMPACT-AND-VISUAL-PROOF'));

    const { tmp, settings } = setupWorkspace();
    try {
      await syncContext({
        rootDir: tmp,
        settings,
        rfcScoreRef: 'v2.88',
        dryRun: false,
        loadManifest: async () => ({
          manifest: { ...SAMPLE_MANIFEST, rules: SAMPLE_MANIFEST.rules.slice(0, 1) },
          source: 'mock://v2.88/partial',
          sourceMode: 'remote',
        }),
      });
      const checked = await checkContext({
        rootDir: tmp,
        settings,
        rfcScoreRef: 'v2.88',
        loadManifest: async () => ({
          manifest: SAMPLE_MANIFEST,
          source: 'mock://v2.88/full',
          sourceMode: 'remote',
        }),
      });
      assert.equal(checked.ok, false);
      assert.ok(checked.findings.some((f) => f.code === 'adapter-drift'));
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
