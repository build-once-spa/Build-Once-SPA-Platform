import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { checkContext } from '../contextCheck.ts';
import { renderContextBody, renderTargets } from '../contextRender.ts';
import { syncContext } from '../contextSync.ts';
import { applyContextInstallPlan, computeContextInstallDrift } from '../install/contextInstall.ts';
import {
  CONTEXT_HARNESS_INSTALL_TARGETS,
  resolveHarnessInstallTarget,
  resolveRegistryInstallPath,
} from '../install/installTargets.ts';
import { resolveContextRule } from '../rules/contextRuleResolve.ts';
import { loadContextSources } from '../contextSource.ts';
import type { ContextFindingCode } from '../types.ts';
import {
  CONTRACT_MANIFEST,
  CONTRACT_PIN_VERSION,
  CONTRACT_RULES,
  createContractSettings,
  writeContractWorkspace,
} from './contextPipelineFixtures.ts';

const DIGEST_LINE_RE = /^- `([A-Z0-9-]+)` \((MUST|SHOULD); cues: [^)]+\) — .+$/;

const loadMockManifest = async () => ({
  manifest: CONTRACT_MANIFEST,
  source: 'mock',
  sourceMode: 'local' as const,
});

const extractDigestIds = (markdown: string): string[] => {
  const start = markdown.indexOf('## Rule digest');
  if (start < 0) return [];
  const end = markdown.indexOf('\n## ', start + 1);
  const block = end < 0 ? markdown.slice(start) : markdown.slice(start, end);
  return block
    .split('\n')
    .map((line) => DIGEST_LINE_RE.exec(line)?.[1])
    .filter((id): id is string => id !== undefined);
};

describe('deterministic context pipeline contract (#260)', () => {
  it('enforces sync determinism, budgets, shuffle invariance, scope/verbatim isolation, and legacy parity', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-ctx-contract-'));
    try {
      writeContractWorkspace(dir);
      const globalCfg = createContractSettings('global', 16384);
      const wsCfg = createContractSettings('workspace', 8192);

      const sync1 = await syncContext({
        rootDir: dir,
        settings: globalCfg,
        rfcScoreRef: CONTRACT_PIN_VERSION,
        dryRun: false,
        loadManifest: loadMockManifest,
      });
      assert.equal(sync1.findings.length, 0);
      assert.equal(sync1.entries.every((e) => e.status === 'created'), true);

      const sync2 = await syncContext({
        rootDir: dir,
        settings: globalCfg,
        rfcScoreRef: CONTRACT_PIN_VERSION,
        dryRun: false,
        loadManifest: loadMockManifest,
      });
      assert.equal(sync2.entries.every((e) => e.status === 'unchanged'), true);

      const globalCheck = await checkContext({
        rootDir: dir,
        settings: globalCfg,
        rfcScoreRef: CONTRACT_PIN_VERSION,
        loadManifest: loadMockManifest,
      });
      assert.equal(globalCheck.ok, true);
      assert.equal(globalCheck.findings.length, 0);
      assert.ok(globalCheck.l0Bytes <= 16384);

      const syncWs = await syncContext({
        rootDir: dir,
        settings: wsCfg,
        rfcScoreRef: CONTRACT_PIN_VERSION,
        dryRun: false,
        loadManifest: loadMockManifest,
      });
      assert.equal(syncWs.findings.length, 0);
      const wsCheck = await checkContext({
        rootDir: dir,
        settings: wsCfg,
        rfcScoreRef: CONTRACT_PIN_VERSION,
        loadManifest: loadMockManifest,
      });
      assert.equal(wsCheck.ok, true);
      assert.ok(wsCheck.l0Bytes <= 8192);

      const globalText = fs.readFileSync(path.join(dir, 'dist/AGENTS.global.md'), 'utf8');
      const wsText = fs.readFileSync(path.join(dir, 'AGENTS.md'), 'utf8');
      assert.match(globalText, /Symbols are obligations, not summaries\./);
      assert.match(globalText, /Unresolvable ID → stop and report; never guess\./);

      const globalIds = extractDigestIds(globalText);
      const wsIds = extractDigestIds(wsText);
      assert.deepEqual(globalIds, ['CORE-STRICT-01', 'CORE-DOCS-02']);
      assert.deepEqual(wsIds, ['WS-BUILD-01', 'WS-TESTS-02']);
      assert.equal(globalIds.includes('CORE-VERBATIM-00'), false);
      assert.match(globalText, /`CORE-VERBATIM-00`/);

      // Registry order shuffle yields byte-identical adapters
      fs.writeFileSync(
        path.join(dir, 'rules/registry.json'),
        JSON.stringify({
          schemaVersion: '1.0',
          version: '1.0.0',
          rules: [...CONTRACT_RULES].reverse(),
        }),
      );
      const shuffledSync = await syncContext({
        rootDir: dir,
        settings: globalCfg,
        rfcScoreRef: CONTRACT_PIN_VERSION,
        dryRun: false,
        loadManifest: loadMockManifest,
      });
      assert.equal(shuffledSync.entries.every((e) => e.status === 'unchanged'), true);
      assert.equal(fs.readFileSync(path.join(dir, 'dist/AGENTS.global.md'), 'utf8'), globalText);

      // Disabled digest matches legacy output (no rules config) byte-for-byte
      const sources = loadContextSources(dir, globalCfg);
      assert.ok(sources);
      const disabledBody = renderContextBody(sources, { manifestVersion: CONTRACT_PIN_VERSION, rfcs: ['RFC-001'] }, { ...globalCfg.rules, digest: { enabled: false, verbatimIds: [] } });
      const legacyBody = renderContextBody(sources, { manifestVersion: CONTRACT_PIN_VERSION, rfcs: ['RFC-001'] });
      assert.equal(disabledBody, legacyBody);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('fails closed on invalid registries while preserving existing adapters byte-for-byte', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-ctx-failclosed-'));
    try {
      writeContractWorkspace(dir);
      const cfg = createContractSettings('global', 16384);
      await syncContext({
        rootDir: dir,
        settings: cfg,
        rfcScoreRef: CONTRACT_PIN_VERSION,
        dryRun: false,
        loadManifest: loadMockManifest,
      });
      const golden = fs.readFileSync(path.join(dir, 'dist/AGENTS.global.md'), 'utf8');

      const cases: readonly { readonly name: string; readonly expectedCode: ContextFindingCode; readonly mutate: () => Partial<typeof cfg.rules> }[] = [
        {
          name: 'missing registry',
          expectedCode: 'rules-registry-missing',
          mutate: () => ({ registryPath: 'rules/missing.json' }),
        },
        {
          name: 'invalid json',
          expectedCode: 'rules-registry-invalid',
          mutate: () => {
            fs.writeFileSync(path.join(dir, 'rules/registry.json'), '{broken');
            return {};
          },
        },
        {
          name: 'missing rules array',
          expectedCode: 'rules-registry-invalid',
          mutate: () => {
            fs.writeFileSync(path.join(dir, 'rules/registry.json'), '{"schemaVersion":"1.0"}');
            return {};
          },
        },
        {
          name: 'duplicate id',
          expectedCode: 'rule-duplicate-id',
          mutate: () => {
            fs.writeFileSync(path.join(dir, 'rules/registry.json'), JSON.stringify({ rules: [CONTRACT_RULES[0], CONTRACT_RULES[0]] }));
            return {};
          },
        },
        {
          name: 'duplicate alias',
          expectedCode: 'rule-duplicate-alias',
          mutate: () => {
            fs.writeFileSync(path.join(dir, 'rules/registry.json'), JSON.stringify({ rules: [CONTRACT_RULES[0], { ...CONTRACT_RULES[2], aliases: ['LEGACY-NO-ANY'] }] }));
            return {};
          },
        },
        {
          name: 'invalid field',
          expectedCode: 'rule-invalid-field',
          mutate: () => {
            fs.writeFileSync(path.join(dir, 'rules/registry.json'), JSON.stringify({
              rules: [{
                id: 'BAD',
                scope: 'invalid',
                tier: 'MUST',
                title: 'x',
                cues: [],
                module: 'style-rules',
                anchor: 'a',
              }]
            }));
            return {};
          },
        },
        {
          name: 'missing anchor',
          expectedCode: 'rule-anchor-missing',
          mutate: () => {
            fs.writeFileSync(path.join(dir, 'rules/registry.json'), JSON.stringify({ rules: [{ ...CONTRACT_RULES[0], anchor: 'MISSING-ANCHOR' }] }));
            return {};
          },
        },
        {
          name: 'unknown verbatim',
          expectedCode: 'rule-verbatim-unknown',
          mutate: () => {
            writeContractWorkspace(dir);
            return { digest: { enabled: true, verbatimIds: ['NO-SUCH-VERBATIM'] } };
          },
        },
        {
          name: 'unknown patch',
          expectedCode: 'rule-patch-unknown',
          mutate: () => {
            writeContractWorkspace(dir);
            return { patches: [{ op: 'disable', id: 'NO-SUCH-RULE' }] };
          },
        },
      ];

      for (const testCase of cases) {
        const nextCfg = { ...cfg, rules: { ...cfg.rules, ...testCase.mutate() } };
        const res = await syncContext({
          rootDir: dir,
          settings: nextCfg,
          rfcScoreRef: CONTRACT_PIN_VERSION,
          dryRun: false,
          loadManifest: loadMockManifest,
        });
        assert.equal(res.findings.some((f) => f.code === testCase.expectedCode), true, `${testCase.name} expected ${testCase.expectedCode}`);
        assert.equal(fs.readFileSync(path.join(dir, 'dist/AGENTS.global.md'), 'utf8'), golden, `${testCase.name} must not mutate existing adapter`);
      }
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('verifies temp-home install parity, drift detection, and exhaustive offline rule resolution', async () => {
    const base = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-ctx-install-resolve-'));
    const repo = path.join(base, 'repo');
    const home = path.join(base, 'home');
    const ws = path.join(base, 'workspace');
    const arbitraryCwd = path.join(base, 'elsewhere');
    for (const d of [repo, home, ws, arbitraryCwd]) fs.mkdirSync(d, { recursive: true });

    try {
      writeContractWorkspace(repo);
      const globalCfg = createContractSettings('global', 16384);
      const wsCfg = createContractSettings('workspace', 8192);
      await syncContext({
        rootDir: repo,
        settings: globalCfg,
        rfcScoreRef: CONTRACT_PIN_VERSION,
        dryRun: false,
        loadManifest: loadMockManifest,
      });
      await syncContext({
        rootDir: repo,
        settings: wsCfg,
        rfcScoreRef: CONTRACT_PIN_VERSION,
        dryRun: false,
        loadManifest: loadMockManifest,
      });

      // Generate cursor/copilot targets in repo so all 6 harnesses have canonical sources
      const roots = { homeDir: home, workspaceDir: ws };
      assert.equal(CONTEXT_HARNESS_INSTALL_TARGETS.length, 6);

      const claudeTarget = resolveHarnessInstallTarget('claude', roots);
      const plan = {
        files: [
          { from: path.join(repo, 'dist/AGENTS.global.md'), to: resolveHarnessInstallTarget('opencode', roots).path },
          { from: path.join(repo, 'dist/AGENTS.global.md'), to: resolveHarnessInstallTarget('codex', roots).path },
          { from: path.join(repo, 'dist/GEMINI.global.md'), to: resolveHarnessInstallTarget('gemini', roots).path },
          {
            from: path.join(repo, 'dist/CLAUDE.global.md'),
            to: claudeTarget.path,
            ...(claudeTarget.optionalDir ? { optionalDir: claudeTarget.optionalDir } : {}),
          },
          { from: path.join(repo, '.cursor/rules/core.mdc'), to: resolveHarnessInstallTarget('cursor', roots).path },
          { from: path.join(repo, '.github/copilot-instructions.md'), to: resolveHarnessInstallTarget('copilot', roots).path },
          { from: path.join(repo, 'rules/registry.json'), to: resolveRegistryInstallPath(roots) },
        ],
        directories: [{ from: path.join(repo, '.ai/modules'), to: path.join(home, '.config/ai-context/modules') }],
        pointers: [{ path: path.join(ws, 'TASKS.md'), content: '# Pointer\n' }],
      };

      // Optional-dir skip when ~/.claude absent
      const firstApply = applyContextInstallPlan(plan);
      assert.equal(firstApply.skipped, 1);
      assert.equal(fs.existsSync(claudeTarget.path), false);
      assert.equal(computeContextInstallDrift(plan).ok, true);

      // With ~/.claude present, all 6 harnesses + registry install cleanly and idempotently
      fs.mkdirSync(path.join(home, '.claude'), { recursive: true });
      const secondApply = applyContextInstallPlan(plan);
      assert.equal(secondApply.written, 1);
      assert.equal(applyContextInstallPlan(plan).written, 0);
      assert.equal(computeContextInstallDrift(plan).ok, true);

      const canonicalGlobal = fs.readFileSync(path.join(repo, 'dist/AGENTS.global.md'), 'utf8');
      for (const h of ['opencode', 'codex'] as const) {
        const installed = fs.readFileSync(resolveHarnessInstallTarget(h, roots).path, 'utf8');
        assert.equal(installed, canonicalGlobal);
        assert.match(installed, new RegExp(`<!-- rfc-pin: manifest=${CONTRACT_PIN_VERSION} -->`));
      }
      assert.equal(fs.readFileSync(resolveHarnessInstallTarget('gemini', roots).path, 'utf8'), fs.readFileSync(path.join(repo, 'dist/GEMINI.global.md'), 'utf8'));
      assert.equal(fs.readFileSync(claudeTarget.path, 'utf8'), fs.readFileSync(path.join(repo, 'dist/CLAUDE.global.md'), 'utf8'));

      // Drift detection: missing & stale installed files + pointers
      fs.writeFileSync(resolveHarnessInstallTarget('codex', roots).path, '# stale\n');
      assert.ok(computeContextInstallDrift(plan).drift.some((d) => d.kind === 'stale-installed-file'));
      fs.rmSync(resolveHarnessInstallTarget('codex', roots).path);
      assert.ok(computeContextInstallDrift(plan).drift.some((d) => d.kind === 'missing-installed-file'));
      fs.writeFileSync(path.join(ws, 'TASKS.md'), '# drifted pointer\n');
      assert.ok(computeContextInstallDrift(plan).drift.some((d) => d.kind === 'stale-pointer'));
      applyContextInstallPlan(plan);

      // Exhaustive offline resolver check from arbitrary cwd using installed registry + installed modules
      const installedRegPath = resolveRegistryInstallPath(roots);
      const installedSettings = {
        ...globalCfg,
        sourceDir: path.join(home, '.config/ai-context'),
        coreFile: path.relative(path.join(home, '.config/ai-context'), resolveHarnessInstallTarget('opencode', roots).path),
        modulesDir: 'modules',
        rules: {
          registryPath: installedRegPath,
          scope: 'global' as const,
          digest: { enabled: true, verbatimIds: ['CORE-VERBATIM-00'] },
        },
      };
      const digestIds = [...extractDigestIds(canonicalGlobal), ...extractDigestIds(fs.readFileSync(path.join(repo, 'AGENTS.md'), 'utf8'))];
      for (const id of digestIds) {
        const res = await resolveContextRule({
          rootDir: arbitraryCwd,
          settings: installedSettings,
          rfcScoreRef: CONTRACT_PIN_VERSION,
          requestedId: id,
        });
        assert.equal(res.ok, true, `Failed resolving ${id}: ${res.message}`);
        assert.equal(res.exitCode, 0);
        assert.equal(res.data?.canonicalId, id);
        assert.ok((res.data?.text.length ?? 0) > 10);
      }

      const aliasRes = await resolveContextRule({
        rootDir: repo,
        settings: globalCfg,
        rfcScoreRef: CONTRACT_PIN_VERSION,
        requestedId: 'LEGACY-NO-ANY',
      });
      assert.equal(aliasRes.ok, true);
      assert.equal(aliasRes.data?.canonicalId, 'CORE-STRICT-01');

      const missingRes = await resolveContextRule({
        rootDir: repo,
        settings: globalCfg,
        rfcScoreRef: CONTRACT_PIN_VERSION,
        requestedId: 'UNKNOWN-SYMBOL-999',
      });
      assert.equal(missingRes.ok, false);
      assert.equal(missingRes.exitCode, 1);

      const unconfiguredRes = await resolveContextRule({
        rootDir: repo,
        settings: { ...globalCfg, rules: { scope: 'global', digest: { enabled: false, verbatimIds: [] } } },
        rfcScoreRef: CONTRACT_PIN_VERSION,
        requestedId: 'CORE-STRICT-01',
      });
      assert.equal(unconfiguredRes.ok, false);
      assert.equal(unconfiguredRes.exitCode, 2);

      // Render targets check across all kinds
      const sources = loadContextSources(repo, globalCfg);
      assert.ok(sources);
      assert.equal(renderTargets(repo, globalCfg, sources, { manifestVersion: CONTRACT_PIN_VERSION, rfcs: ['RFC-001'] }).length, 3);
    } finally {
      fs.rmSync(base, { recursive: true, force: true });
    }
  });
});
