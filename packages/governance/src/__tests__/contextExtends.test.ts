import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { DEFAULT_AI_CONTEXT_CONFIG, DEFAULT_GOVERNANCE_CONFIG } from '../config/defaults/governanceDefaults.ts';
import { mergeGovernanceConfig } from '../config/merge/mergeConfig.ts';
import { checkContext } from '../context/contextCheck.ts';
import { renderContextBody } from '../context/contextRender.ts';
import { loadContextSources, loadExtendedContextSources } from '../context/contextSource.ts';
import { syncContext } from '../context/contextSync.ts';
import type { AiContextSettings, RfcPin } from '../context/types.ts';
import { cleanup, fixtureSettings, makeContextRepo } from './contextFixtures.ts';

const PIN: RfcPin = { manifestVersion: 'v9.9', rfcs: ['RFC-001', 'RFC-003'] };

function writeBasePack(
  rootDir: string,
  name: string,
  pack: {
    readonly core: string;
    readonly modules?: Readonly<Record<string, string>>;
    readonly env?: string;
  },
): string {
  const base = path.join(rootDir, name);
  fs.mkdirSync(path.join(base, 'modules'), { recursive: true });
  fs.writeFileSync(path.join(base, 'core.md'), pack.core);
  for (const [file, body] of Object.entries(pack.modules ?? {})) {
    fs.writeFileSync(path.join(base, 'modules', file), body);
  }
  if (pack.env !== undefined) fs.writeFileSync(path.join(base, 'modules', 'environment.md'), pack.env);

  return base;
}

function withExtends(extendsList: readonly string[], overrides: Partial<AiContextSettings> = {}): AiContextSettings {
  return fixtureSettings({ ...overrides, extends: [...extendsList] });
}

describe('aiContext.extends config merge', () => {
  it('should default extends to an empty array and replace it on override', () => {
    assert.deepEqual(DEFAULT_AI_CONTEXT_CONFIG.extends, []);

    const once = mergeGovernanceConfig(DEFAULT_GOVERNANCE_CONFIG, {
      aiContext: { extends: ['base-a', 'base-b'], budgets: { alwaysLoadedBytes: 8000 } },
    });
    assert.deepEqual(once.aiContext.extends, ['base-a', 'base-b']);
    assert.equal(once.aiContext.sourceDir, '.ai');
    assert.equal(once.aiContext.budgets.alwaysLoadedBytes, 8000);

    const twice = mergeGovernanceConfig(once, { aiContext: { extends: ['base-c'] } });
    assert.deepEqual(twice.aiContext.extends, ['base-c'], 'extends is replace, not concat');
    assert.equal(twice.lint, DEFAULT_GOVERNANCE_CONFIG.lint);
  });
});

describe('context extends composition', () => {
  it('should compose a single base pack beneath local sources and let local modules override base modules', () => {
    const dir = makeContextRepo({
      core: '# Local\n\nLocal rule.\n',
      env: '- local fact (verifiedAt: 2026-12-20)\n',
    });
    try {
      writeBasePack(dir, 'base-pack', {
        core: '# Base\n\nBase rule.\n',
        modules: {
          'release.md': '---\ndescription: Base release steps\n---\nBase steps.\n',
          'shared.md': '---\ndescription: Base-only module\n---\nBase body.\n',
        },
        env: '- base fact (verifiedAt: 2026-12-01)\n',
      });
      fs.writeFileSync(
        path.join(dir, '.ai', 'modules', 'release.md'),
        '---\ndescription: Local release steps\n---\nLocal steps.\n',
      );

      const settings = withExtends(['base-pack']);
      const sources = loadContextSources(dir, settings);
      assert.ok(sources);
      assert.equal(sources.core, '# Base\n\nBase rule.\n\n# Local\n\nLocal rule.\n');
      assert.deepEqual(
        sources.modules.map((m) => m.name),
        ['release', 'shared'],
      );
      assert.equal(sources.modules.find((m) => m.name === 'release')?.description, 'Local release steps');
      assert.match(sources.modules.find((m) => m.name === 'release')?.body ?? '', /Local steps/);
      assert.deepEqual(
        sources.environment.map((f) => f.text),
        ['base fact', 'local fact'],
      );

      const body = renderContextBody(sources, PIN);
      assert.match(body, /`release` — Local release steps/);
      assert.match(body, /`shared` — Base-only module/);
      assert.doesNotMatch(body, /Base release steps/);
      assert.ok(body.indexOf('# Base') < body.indexOf('# Local'), 'base core precedes local core');
    } finally {
      cleanup(dir);
    }
  });

  it('should apply multiple extends in declared order with later packs overriding earlier ones', () => {
    const dir = makeContextRepo({ core: '# Local\n\nLocal.\n' });
    try {
      writeBasePack(dir, 'base-one', {
        core: '# Base One\n',
        modules: {
          'shared.md': '---\ndescription: From one\n---\nOne.\n',
          'only-one.md': '---\ndescription: Only one\n---\n1.\n',
        },
        env: '- shared fact (verifiedAt: 2026-12-01)\n- first only (verifiedAt: 2026-12-01)\n',
      });
      writeBasePack(dir, 'base-two', {
        core: '# Base Two\n',
        modules: { 'shared.md': '---\ndescription: From two\n---\nTwo.\n' },
        env: '- shared fact (verifiedAt: 2026-12-21)\n- second only (verifiedAt: 2026-12-21)\n',
      });

      const sources = loadContextSources(dir, withExtends(['base-one', 'base-two']));
      assert.ok(sources);
      assert.equal(sources.core, '# Base One\n\n# Base Two\n\n# Local\n\nLocal.\n');
      assert.equal(sources.modules.find((m) => m.name === 'shared')?.description, 'From two');
      assert.equal(sources.modules.find((m) => m.name === 'only-one')?.description, 'Only one');
      assert.deepEqual(
        sources.environment,
        [
          { text: 'shared fact', verifiedAt: '2026-12-21' },
          { text: 'first only', verifiedAt: '2026-12-01' },
          { text: 'second only', verifiedAt: '2026-12-21' },
        ],
      );
    } finally {
      cleanup(dir);
    }
  });

  it('should report missing, coreless, and duplicate extends entries and refuse to sync on errors', async () => {
    const dir = makeContextRepo();
    try {
      writeBasePack(dir, 'base-pack', { core: '# Base\n' });
      fs.mkdirSync(path.join(dir, 'coreless', 'modules'), { recursive: true });
      const settings = withExtends(['base-pack', 'missing-pack', 'coreless', 'base-pack']);

      const loaded = loadExtendedContextSources(dir, settings);
      assert.deepEqual(
        loaded.findings.map((f) => f.code),
        ['extends-missing', 'extends-missing', 'extends-duplicate'],
      );
      assert.ok(loaded.findings.every((f) => f.severity === 'error'));

      const check = await checkContext({ rootDir: dir, settings, rfcScoreRef: 'v1.0' });
      assert.equal(check.ok, false);
      assert.ok(check.findings.some((f) => f.code === 'extends-missing'));
      assert.ok(check.findings.some((f) => f.code === 'extends-duplicate'));

      const sync = await syncContext({
        rootDir: dir,
        settings,
        rfcScoreRef: 'v1.0',
        dryRun: false,
      });
      assert.deepEqual(sync.entries, []);
      assert.ok(sync.findings.some((f) => f.code === 'extends-missing'));
      assert.equal(fs.existsSync(path.join(dir, 'AGENTS.md')), false, 'no writes on extends errors');
    } finally {
      cleanup(dir);
    }
  });

  it('should include base content in the always-loaded budget check', async () => {
    const dir = makeContextRepo({ core: '# Local\n\nLocal.\n' });
    try {
      writeBasePack(dir, 'big-base', { core: `# Base\n\n${'x'.repeat(16384)}\n` });
      const settings = withExtends(['big-base'], { budgets: { alwaysLoadedBytes: 16384 } });
      await syncContext({
        rootDir: dir,
        settings,
        rfcScoreRef: 'v1.0',
        dryRun: false,
      });
      const check = await checkContext({ rootDir: dir, settings, rfcScoreRef: 'v1.0' });
      assert.ok(check.l0Bytes > 16384);
      assert.ok(check.findings.some((f) => f.code === 'budget-exceeded'));
      assert.equal(check.ok, false);
    } finally {
      cleanup(dir);
    }
  });

  it('should render byte-stable output and report unchanged on a second sync', async () => {
    const dir = makeContextRepo({ core: '# Local\n\nLocal.\n' });
    try {
      writeBasePack(dir, 'base-pack', {
        core: '# Base\n\nBase.\n',
        modules: { 'base-mod.md': '---\ndescription: Base module\n---\nBody.\n' },
      });
      const settings = withExtends(['base-pack']);
      const first = loadContextSources(dir, settings);
      const second = loadContextSources(dir, settings);
      assert.ok(first && second);
      assert.equal(renderContextBody(first, PIN), renderContextBody(second, PIN));

      const sync1 = await syncContext({
        rootDir: dir,
        settings,
        rfcScoreRef: 'v1.0',
        dryRun: false,
      });
      assert.equal(sync1.entries[0]?.status, 'created');
      const sync2 = await syncContext({
        rootDir: dir,
        settings,
        rfcScoreRef: 'v1.0',
        dryRun: false,
      });
      assert.equal(sync2.entries[0]?.status, 'unchanged');
      const check = await checkContext({ rootDir: dir, settings, rfcScoreRef: 'v1.0' });
      assert.deepEqual(check.findings, []);
      assert.equal(check.ok, true);
    } finally {
      cleanup(dir);
    }
  });

  it('should keep pin generation and registry anchors/digest working across composed modules', async () => {
    const dir = makeContextRepo({ core: '# Local\n\nLocal.\n' });
    try {
      writeBasePack(dir, 'base-pack', {
        core: '# Base\n\nBase.\n',
        modules: {
          'rules.md': '---\ndescription: Base anchored rules\n---\n<!-- rule:R-COMPOSED -->\nComposed rule body.\n',
        },
      });
      fs.writeFileSync(
        path.join(dir, 'rules.json'),
        JSON.stringify({
          schemaVersion: '1.0',
          rules: [
            {
              id: 'CORE-TEST-01',
              scope: 'global',
              tier: 'MUST',
              title: 'Composed anchor rule',
              cues: ['ALWAYS'],
              module: 'rules',
              anchor: 'R-COMPOSED',
            },
          ],
        }),
      );
      const settings = withExtends(['base-pack'], {
        rules: {
          registryPath: 'rules.json',
          scope: 'global',
          digest: { enabled: true, verbatimIds: [] },
        },
      });
      await syncContext({
        rootDir: dir,
        settings,
        rfcScoreRef: 'v1.0',
        dryRun: false,
      });
      const check = await checkContext({ rootDir: dir, settings, rfcScoreRef: 'v1.0' });
      assert.deepEqual(check.findings, []);
      assert.equal(check.pin?.manifestVersion, 'v9.9');

      const adapter = fs.readFileSync(path.join(dir, 'AGENTS.md'), 'utf8');
      assert.match(adapter, /manifest=v9\.9/);
      assert.match(adapter, /Rule digest \(global; resolve before acting\)/);
      assert.match(adapter, /CORE-TEST-01/);
      assert.match(adapter, /Composed anchor rule/);
    } finally {
      cleanup(dir);
    }
  });
});
