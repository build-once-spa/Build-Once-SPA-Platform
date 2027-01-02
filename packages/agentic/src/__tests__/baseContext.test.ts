import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  AGENTIC_BASE_CONTEXT_DIR,
  AGENTIC_BASE_RULES_REGISTRY_PATH,
  evaluateRuleRegistry,
  loadContextSources,
  loadExtendedContextSources,
  loadGovernanceConfig,
  renderContextBody,
  renderForKind,
  resolveAgenticBaseContextDir,
  resolveAgenticBaseRulesRegistryPath,
} from '../index.ts';

interface BaseManifest {
  readonly schemaVersion: string;
  readonly version: string;
  readonly name: string;
  readonly coreFile: string;
  readonly modulesDir: string;
  readonly rulesFile?: string;
  readonly files: readonly string[];
  readonly sha256: string;
}

function readManifest(dir: string): BaseManifest {
  return JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8')) as BaseManifest;
}

function computePackHash(dir: string, files: readonly string[]): string {
  const hash = createHash('sha256');
  for (const rel of files) {
    hash.update(rel, 'utf8');
    hash.update(Buffer.from([0]));
    hash.update(fs.readFileSync(path.join(dir, rel)));
    hash.update(Buffer.from([0]));
  }

  return hash.digest('hex');
}

function contentFiles(dir: string, manifest: BaseManifest): string[] {
  const modulesDir = path.join(dir, manifest.modulesDir);
  const modules = fs
    .readdirSync(modulesDir)
    .filter((name) => name.endsWith('.md'))
    .sort()
    .map((name) => `${manifest.modulesDir}/${name}`);

  return [manifest.coreFile, ...modules, ...(manifest.rulesFile ? [manifest.rulesFile] : [])];
}

describe('bundled base context pack', () => {
  it('should resolve the package asset directory and list its core, modules, and manifest', () => {
    const dir = resolveAgenticBaseContextDir();
    assert.equal(dir, AGENTIC_BASE_CONTEXT_DIR);
    assert.equal(fs.existsSync(path.join(dir, 'core.md')), true);
    assert.equal(fs.existsSync(path.join(dir, 'manifest.json')), true);
    assert.deepEqual(
      fs.readdirSync(path.join(dir, 'modules')).sort(),
      [
        'collaboration-worklog.md',
        'docs-tooling.md',
        'engineering-contracts.md',
        'security-privacy-hygiene.md',
        'verification-delivery.md',
      ],
    );
  });

  it('should validate the manifest schema, file list, golden hash, and package files entry', () => {
    const dir = resolveAgenticBaseContextDir();
    const manifest = readManifest(dir);
    assert.equal(manifest.schemaVersion, '1.0');
    assert.equal(manifest.name, '@build-once-spa/agentic/base-context');
    assert.equal(manifest.coreFile, 'core.md');
    assert.equal(manifest.modulesDir, 'modules');
    assert.deepEqual(manifest.files, contentFiles(dir, manifest));
    assert.equal(computePackHash(dir, manifest.files), manifest.sha256);

    const pkgPath = fileURLToPath(new URL('../../package.json', import.meta.url));
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as { files?: string[] };
    assert.ok(pkg.files?.includes('base-context'), 'published files must include base-context');
  });

  it('should keep private markers, hand-typed pins, and duplicate anchors out of the pack', () => {
    const dir = resolveAgenticBaseContextDir();
    const manifest = readManifest(dir);
    const privateMarkers = [
      '@bbcawodu',
      '/Users/',
      'Build-Once SPA',
      'ComputerScienceGuide',
      'best-media-software-system-ever',
    ];
    const anchors = new Set<string>();
    const text = manifest.files.map((rel) => fs.readFileSync(path.join(dir, rel), 'utf8')).join('\n');

    for (const marker of privateMarkers) {
      assert.equal(text.includes(marker), false, `base pack must not contain private marker: ${marker}`);
    }
    assert.doesNotMatch(text, /\bRFC-\d{3}\s+v\d+\.\d+/);
    assert.doesNotMatch(text, /(?:ghp_|github_pat_|sk-|AKIA)[A-Za-z0-9_]{16,}/);

    for (const rel of manifest.files.filter((item) => item.startsWith(`${manifest.modulesDir}/`))) {
      const raw = fs.readFileSync(path.join(dir, rel), 'utf8');
      assert.match(raw, /^---\ndescription: .+\n---\n/, `${rel} needs a one-line description`);
      for (const match of raw.matchAll(/<!-- rule:([A-Za-z0-9-]+) -->/g)) {
        const anchor = match[1] ?? '';
        assert.match(anchor, /^RFC-00[1-7]-[A-Z0-9-]+$/, `unexpected anchor ${anchor}`);
        assert.equal(anchors.has(anchor), false, `duplicate anchor ${anchor}`);
        anchors.add(anchor);
      }
    }
    assert.ok(anchors.size >= 10, 'base modules should expose anchored rule markers');
  });

  it('should keep the always-loaded base core within the headroom for both 16,384 B and 8,192 B packs', () => {
    const dir = resolveAgenticBaseContextDir();
    const core = fs.readFileSync(path.join(dir, 'core.md'), 'utf8');
    const coreBytes = Buffer.byteLength(core, 'utf8');
    assert.ok(coreBytes <= 2400, `base core ${coreBytes} B must leave >= 5,792 B for workspace overlays`);
    for (const ruleId of [
      'RFC-004-PLAN-TICKET-GATE',
      'RFC-004-PROGRESS-OBSERVABILITY-AND-PEDAGOGY',
      'RFC-004-CHECKPOINT-GATE',
      'RFC-006-PARALLEL-INDEPENDENT-EXECUTION',
      'CORE-CHECKPOINT-GATE',
    ]) {
      assert.equal(core.includes(ruleId), true, `base core.md must surface ${ruleId}`);
    }
    assert.equal(core.includes('read-only investigation'), true);
    assert.equal(core.includes('zero-tool'), true);
    assert.equal(core.includes('exact command/script path'), true);
    assert.equal(core.includes('approach/reasoning'), true);
    assert.equal(core.includes('per-command outputs'), true);
    assert.equal(core.includes('`---`-delimited'), true);
  });

  it('should expose the bundled base rule registry with valid module anchors and zero private paths', async () => {
    const registryPath = resolveAgenticBaseRulesRegistryPath();
    assert.equal(registryPath, AGENTIC_BASE_RULES_REGISTRY_PATH);
    assert.equal(fs.existsSync(registryPath), true);

    const loaded = await loadGovernanceConfig(resolveAgenticBaseContextDir());
    const rules = {
      registryPath,
      scope: 'global' as const,
      digest: { enabled: true, verbatimIds: [] },
    };
    const sources = loadContextSources(resolveAgenticBaseContextDir(), {
      ...loaded.config.aiContext,
      sourceDir: resolveAgenticBaseContextDir(),
      rules,
    });
    assert.ok(sources);
    const evaluation = evaluateRuleRegistry(sources, rules);
    assert.equal(evaluation.findings.length, 0);
    assert.equal(evaluation.registry?.version, 'v2.92');
    assert.equal(evaluation.registry?.rules.length, 90);
    assert.equal(
      evaluation.registry?.rules.some((r) => r.id === 'RFC-005-TRANSITIVE-SURFACE-IMPACT-AND-VISUAL-PROOF' && r.tier === 'MUST'),
      true,
    );
    assert.equal(
      evaluation.registry?.rules.some((r) => r.id === 'RFC-001-BACKWARDS-COMPAT-ADDITIVE' && r.tier === 'MUST'),
      true,
    );
    assert.equal(
      evaluation.registry?.rules.some((r) => r.anchor === 'RFC-001-SHARED-CORE-HARNESS-FIRST' && r.tier === 'SHOULD'),
      true,
    );
  });

  it('renders all adapter kinds for the 90-rule v2.92 pack under 16,384 B with cue-index and dedupeInheritedCore', async () => {
    const dir = resolveAgenticBaseContextDir();
    const registryPath = resolveAgenticBaseRulesRegistryPath();
    const loaded = await loadGovernanceConfig(dir);
    const rules = {
      registryPath,
      scope: 'global' as const,
      digest: { enabled: true, format: 'cue-index' as const, verbatimIds: [] },
    };
    const extended = loadExtendedContextSources(dir, {
      ...loaded.config.aiContext,
      extends: [dir],
      dedupeInheritedCore: true,
      sourceDir: dir,
      rules,
    });
    assert.deepEqual(extended.findings, []);
    assert.ok(extended.sources);
    const body = renderContextBody(extended.sources, { manifestVersion: 'v2.92', rfcs: [] }, rules);
    for (const kind of [
      'agents-md',
      'claude-md',
      'gemini-md',
      'cursor-rules',
      'copilot-instructions',
      'portable-profile',
    ]) {
      const rendered = renderForKind(kind, body);
      const bytes = Buffer.byteLength(rendered, 'utf8');
      assert.ok(bytes <= 16384, `${kind} rendered ${bytes} B, exceeding 16,384 B L0 budget`);
      assert.equal(rendered.includes('cue-index'), true, `${kind} must render cue-index digest`);
    }
  });
});
