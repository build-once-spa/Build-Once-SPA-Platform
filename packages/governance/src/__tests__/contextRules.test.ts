import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { DEFAULT_GOVERNANCE_CONFIG, mergeGovernanceConfig } from '../config/index.ts';
import { checkContext } from '../context/contextCheck.ts';
import { renderContextBody } from '../context/contextRender.ts';
import { evaluateRuleRegistry, renderRuleDigest } from '../context/rules/contextRules.ts';
import { syncContext } from '../context/contextSync.ts';
import { loadContextSources } from '../context/contextSource.ts';
import type { ContextFindingCode, RfcPin } from '../context/types.ts';
import { cleanup, fixtureSettings, makeContextRepo } from './contextFixtures.ts';

const PIN: RfcPin = { manifestVersion: 'v9.9', rfcs: ['RFC-001', 'RFC-003'] };

function writeRuleFixture(dir: string, extraRules: readonly Record<string, unknown>[] = []): void {
  fs.mkdirSync(path.join(dir, 'rules'), { recursive: true });
  fs.writeFileSync(
    path.join(dir, 'rules', 'registry.json'),
    JSON.stringify({
      schemaVersion: '1.0',
      version: '1',
      rules: [
        {
          id: 'WS-TEST-01',
          scope: 'workspace',
          tier: 'SHOULD',
          title: 'Workspace rule',
          cues: ['PRE-EDIT'],
          module: 'release',
          anchor: 'WS-TEST-01',
        },
        {
          id: 'CORE-TEST-01',
          scope: 'global',
          tier: 'MUST',
          title: 'Core test rule',
          cues: ['ALWAYS'],
          module: 'communication-core',
          anchor: 'CORE-TEST-01',
          aliases: ['CORE-OLD-01'],
        },
        ...extraRules,
      ],
    }),
  );
  fs.writeFileSync(
    path.join(dir, '.ai', 'modules', 'communication-core.md'),
    '---\ndescription: Communication rules\n---\n<!-- rule:CORE-TEST-01 -->\n- Core rule text.\n',
  );
  fs.appendFileSync(path.join(dir, '.ai', 'modules', 'release.md'), '<!-- rule:WS-TEST-01 -->\n');
}

function rulesSettings(overrides: Partial<NonNullable<ReturnType<typeof fixtureSettings>['rules']>> = {}) {
  return fixtureSettings({
    rules: {
      registryPath: 'rules/registry.json',
      scope: 'global',
      digest: { enabled: true, verbatimIds: [] },
      ...overrides,
    },
  });
}

describe('aiContext.rules config merge', () => {
  it('should default to disabled digest with global scope and empty verbatim ids', () => {
    assert.deepEqual(DEFAULT_GOVERNANCE_CONFIG.aiContext.rules, {
      scope: 'global',
      digest: { enabled: false, verbatimIds: [] },
    });
  });

  it('should enable digest when a registryPath is configured and merge overrides', () => {
    const enabled = mergeGovernanceConfig(DEFAULT_GOVERNANCE_CONFIG, { aiContext: { rules: { registryPath: 'r.json' } } });
    assert.equal(enabled.aiContext.rules.registryPath, 'r.json');
    assert.equal(enabled.aiContext.rules.scope, 'global');
    assert.equal(enabled.aiContext.rules.digest.enabled, true);

    const custom = mergeGovernanceConfig(DEFAULT_GOVERNANCE_CONFIG, {
      aiContext: {
        rules: {
          registryPath: 'r.json',
          scope: 'workspace',
          digest: { verbatimIds: ['CORE-1'] },
        }
      },
    });
    assert.equal(custom.aiContext.rules.scope, 'workspace');
    assert.deepEqual(custom.aiContext.rules.digest.verbatimIds, ['CORE-1']);
  });
});

describe('rule registry evaluation and digest rendering', () => {
  it('should render a deterministic scoped digest and resolution contract into sync/check output', async () => {
    const dir = makeContextRepo();
    try {
      writeRuleFixture(dir);
      const settings = rulesSettings();
      const synced = await syncContext({
        rootDir: dir,
        settings,
        rfcScoreRef: 'v1.0',
        dryRun: false,
      });
      assert.equal(synced.findings.length, 0);
      assert.equal(synced.entries[0]?.status, 'created');
      const checked = await checkContext({ rootDir: dir, settings, rfcScoreRef: 'v1.0' });
      assert.equal(checked.ok, true);
      assert.deepEqual(checked.findings, []);

      const sources = loadContextSources(dir, settings);
      assert.ok(sources);
      const digest = renderRuleDigest(sources, settings.rules);
      assert.match(digest, /Rule digest \(global; resolve before acting\)/);
      assert.match(digest, /`CORE-TEST-01` \(MUST; cues: ALWAYS\) — Core test rule/);
      assert.doesNotMatch(digest, /WS-TEST-01/);
      assert.match(digest, /Unresolvable ID → stop and report; never guess\./);
      assert.match(renderContextBody(sources, PIN, settings.rules), /Rule digest \(global/);
    } finally {
      cleanup(dir);
    }
  });

  it('should render workspace scope only and omit verbatim ids', () => {
    const dir = makeContextRepo();
    try {
      writeRuleFixture(dir);
      const workspaceSettings = rulesSettings({ scope: 'workspace' });
      const workspaceSources = loadContextSources(dir, workspaceSettings);
      assert.ok(workspaceSources);
      const workspaceDigest = renderRuleDigest(workspaceSources, workspaceSettings.rules);
      assert.match(workspaceDigest, /Rule digest \(workspace; resolve before acting\)/);
      assert.match(workspaceDigest, /WS-TEST-01/);
      assert.doesNotMatch(workspaceDigest, /CORE-TEST-01/);

      const globalSettings = rulesSettings({ digest: { enabled: true, verbatimIds: ['CORE-TEST-01'] } });
      const globalSources = loadContextSources(dir, globalSettings);
      assert.ok(globalSources);
      assert.equal(renderRuleDigest(globalSources, globalSettings.rules), '');
    } finally {
      cleanup(dir);
    }
  });

  it('should report missing/invalid registries and fail closed in sync', async () => {
    const dir = makeContextRepo();
    try {
      const missingSettings = rulesSettings({ registryPath: 'rules/missing.json' });
      const missingSync = await syncContext({
        rootDir: dir,
        settings: missingSettings,
        rfcScoreRef: 'v1.0',
        dryRun: false,
      });
      assert.equal(missingSync.entries.length, 0);
      assert.ok(missingSync.findings.some((f) => f.code === 'rules-registry-missing'));
      assert.equal(fs.existsSync(path.join(dir, 'AGENTS.md')), false);
      assert.equal((await checkContext({
        rootDir: dir,
        settings: missingSettings,
        rfcScoreRef: 'v1.0',
      })).ok, false);

      fs.mkdirSync(path.join(dir, 'rules'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'rules', 'registry.json'), '{not json');
      const invalid = await checkContext({
        rootDir: dir,
        settings: rulesSettings(),
        rfcScoreRef: 'v1.0',
      });
      assert.ok(invalid.findings.some((f) => f.code === 'rules-registry-invalid'));
    } finally {
      cleanup(dir);
    }
  });

  it('should flag duplicate ids/aliases, invalid fields, missing anchors, and unknown verbatim ids', () => {
    const dir = makeContextRepo();
    try {
      writeRuleFixture(dir, [
        {
          id: 'CORE-TEST-01',
          scope: 'global',
          tier: 'MUST',
          title: 'Duplicate',
          cues: ['ALWAYS'],
          module: 'communication-core',
          anchor: 'CORE-TEST-01',
        },
        {
          id: 'BAD-01',
          scope: 'global',
          tier: 'MAY',
          title: 'Bad tier',
          cues: [],
          module: 'missing',
          anchor: 'X',
          aliases: ['CORE-OLD-01'],
        },
        {
          id: 'ALIAS-02',
          scope: 'global',
          tier: 'SHOULD',
          title: 'Alias collision',
          cues: ['ALWAYS'],
          module: 'communication-core',
          anchor: 'CORE-TEST-01',
          aliases: ['CORE-OLD-01'],
        },
        {
          id: 'MISSING-ANCHOR',
          scope: 'global',
          tier: 'SHOULD',
          title: 'Missing anchor',
          cues: ['ALWAYS'],
          module: 'communication-core',
          anchor: 'NOPE',
        },
        {
          id: 'ALIAS-ID-01',
          scope: 'global',
          tier: 'SHOULD',
          title: 'Alias equals active id',
          cues: ['ALWAYS'],
          module: 'communication-core',
          anchor: 'CORE-TEST-01',
          aliases: ['WS-TEST-01'],
        },
        {
          id: 'WRONG-ANCHOR',
          scope: 'global',
          tier: 'SHOULD',
          title: 'Anchor in wrong module',
          cues: ['ALWAYS'],
          module: 'release',
          anchor: 'CORE-TEST-01',
        },
        {
          id: 'BAD-SCOPE-01',
          scope: 'invalid',
          tier: 'MUST',
          title: 'Invalid scope',
          cues: ['ALWAYS'],
          module: 'communication-core',
          anchor: 'CORE-TEST-01',
        },
        {
          id: 'BAD-MISSING-01',
          tier: 'MUST',
          title: 'Missing scope',
          cues: ['ALWAYS'],
          module: 'communication-core',
          anchor: 'CORE-TEST-01',
        },
      ]);
      const settings = rulesSettings({ digest: { enabled: true, verbatimIds: ['UNKNOWN-ID'] } });
      const sources = loadContextSources(dir, settings);
      assert.ok(sources);
      const evaluation = evaluateRuleRegistry(sources, settings.rules);
      assert.equal(evaluation.registry, null);
      const codes = evaluation.findings.map((f) => f.code);
      const expected: readonly ContextFindingCode[] = [
        'rule-duplicate-id',
        'rule-duplicate-alias',
        'rule-invalid-field',
        'rule-anchor-missing',
        'rule-verbatim-unknown',
      ];
      for (const code of expected) assert.ok(codes.includes(code), `expected ${code} in ${codes.join(', ')}`);
    } finally {
      cleanup(dir);
    }
  });

  it('should be deterministic across reordered registry input and repeated syncs', async () => {
    const dir = makeContextRepo();
    try {
      writeRuleFixture(dir);
      const settings = rulesSettings();
      const first = await syncContext({
        rootDir: dir,
        settings,
        rfcScoreRef: 'v1.0',
        dryRun: false,
      });
      const firstAdapter = fs.readFileSync(path.join(dir, 'AGENTS.md'), 'utf8');
      assert.equal(first.entries[0]?.status, 'created');
      assert.equal(first.findings.length, 0);

      const second = await syncContext({
        rootDir: dir,
        settings,
        rfcScoreRef: 'v1.0',
        dryRun: false,
      });
      assert.equal(second.entries[0]?.status, 'unchanged');
      assert.equal(fs.readFileSync(path.join(dir, 'AGENTS.md'), 'utf8'), firstAdapter);

      const registryPath = path.join(dir, 'rules', 'registry.json');
      const registry = JSON.parse(fs.readFileSync(registryPath, 'utf8')) as { rules: unknown[] };
      registry.rules.reverse();
      fs.writeFileSync(registryPath, JSON.stringify(registry));

      const third = await syncContext({
        rootDir: dir,
        settings,
        rfcScoreRef: 'v1.0',
        dryRun: false,
      });
      assert.equal(third.entries[0]?.status, 'unchanged');
      assert.equal(fs.readFileSync(path.join(dir, 'AGENTS.md'), 'utf8'), firstAdapter);
    } finally {
      cleanup(dir);
    }
  });

  it('should preserve existing adapters when the registry becomes invalid', async () => {
    const dir = makeContextRepo();
    try {
      writeRuleFixture(dir);
      const settings = rulesSettings();
      await syncContext({
        rootDir: dir,
        settings,
        rfcScoreRef: 'v1.0',
        dryRun: false,
      });
      const before = fs.readFileSync(path.join(dir, 'AGENTS.md'), 'utf8');

      fs.writeFileSync(path.join(dir, 'rules', 'registry.json'), '{invalid');
      const failed = await syncContext({
        rootDir: dir,
        settings,
        rfcScoreRef: 'v1.0',
        dryRun: false,
      });
      assert.equal(failed.entries.length, 0);
      assert.ok(failed.findings.some((finding) => finding.code === 'rules-registry-invalid'));
      assert.equal(fs.readFileSync(path.join(dir, 'AGENTS.md'), 'utf8'), before);
    } finally {
      cleanup(dir);
    }
  });

  it('should render exact digest contract grammar and keep legacy output byte-identical', () => {
    const dir = makeContextRepo();
    try {
      writeRuleFixture(dir);
      const legacySources = loadContextSources(dir, fixtureSettings());
      assert.ok(legacySources);
      const legacyBody = renderContextBody(legacySources, PIN);
      assert.equal(renderContextBody(legacySources, PIN, DEFAULT_GOVERNANCE_CONFIG.aiContext.rules), legacyBody);
      assert.doesNotMatch(legacyBody, /Rule digest/);

      const settings = rulesSettings();
      const sources = loadContextSources(dir, settings);
      assert.ok(sources);
      const digest = renderRuleDigest(sources, settings.rules);
      const expected =
        '## Rule digest (global; resolve before acting)\n\n' +
        'Symbols are obligations, not summaries. Before acting on any symbol, resolve its authoritative rule text from the registry (`rules/registry.json`) and its module anchor, or run `build-once-gov context rule resolve <ID>` / `build-once-agentic context rule resolve <ID>`.\n' +
        'Unresolvable ID → stop and report; never guess.\n\n' +
        '- `CORE-TEST-01` (MUST; cues: ALWAYS) — Core test rule\n';
      assert.equal(digest, expected);

      const ids = [...digest.matchAll(/^- `([^`]+)` \((?:MUST|SHOULD); cues: [^)]+\) — .+$/gm)].map((match) => match[1]);
      assert.deepEqual(ids, ['CORE-TEST-01']);
      assert.equal(renderRuleDigest(sources, rulesSettings({ digest: { enabled: false, verbatimIds: [] } }).rules), '');
      assert.equal(renderRuleDigest(sources, rulesSettings({ digest: { enabled: true, verbatimIds: ['CORE-TEST-01'] } }).rules), '');
    } finally {
      cleanup(dir);
    }
  });
});
