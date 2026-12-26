import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  DEFAULT_AI_CONTEXT_CONFIG,
  evaluateRuleRegistry,
  loadContextSources,
  loadGovernanceConfig,
  renderRuleDigest,
  resolveContextRule,
} from '../index.ts';
import type { AiContextSettings } from '../context/contextTypes.ts';

function setupWorkspace(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-rule-overlays-'));
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(dir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content, 'utf8');
  }
  return dir;
}

const BASE_MOD = `---
description: Contracts module
---
<!-- rule:RFC-001-TS-NO-ANY -->
Never use explicit any in TypeScript.

<!-- rule:RFC-001-MODULARITY-TARGET -->
Keep modules cohesive under 150 LOC.
`;

const EXTRA_MOD = `---
description: Local module
---
<!-- rule:LOCAL-OWN-01 -->
Always keep workspace overlays scoped cleanly.
`;

test('composes base extends registries with local overrides and patches cleanly', async () => {
  const dir = setupWorkspace({
    '.ai/core.md': '# Core\n',
    '.ai/modules/contracts.md': BASE_MOD,
    '.ai/modules/local.md': EXTRA_MOD,
    'base-rules.json': JSON.stringify({
      schemaVersion: '1.0',
      version: '1',
      rules: [
        {
          id: 'BASE-TS-01',
          scope: 'global',
          tier: 'MUST',
          title: 'Strict Typed Baseline',
          cues: ['ALWAYS'],
          module: 'contracts',
          anchor: 'RFC-001-TS-NO-ANY',
        },
        {
          id: 'BASE-MOD-02',
          scope: 'global',
          tier: 'SHOULD',
          title: 'Cohesive Modules',
          cues: ['PRE-EDIT'],
          module: 'contracts',
          anchor: 'RFC-001-MODULARITY-TARGET',
        },
      ],
    }),
    'local-rules.json': JSON.stringify({
      schemaVersion: '1.0',
      rules: [
        {
          id: 'BASE-MOD-02',
          scope: 'global',
          tier: 'MUST',
          title: 'Strict Cohesive Modules (Workspace Escalation)',
          cues: ['ALWAYS'],
          module: 'contracts',
          anchor: 'RFC-001-MODULARITY-TARGET',
        },
      ],
    }),
  });

  const settings: AiContextSettings = {
    ...DEFAULT_AI_CONTEXT_CONFIG,
    rules: {
      extends: ['base-rules.json'],
      registryPath: 'local-rules.json',
      patches: [
        {
          op: 'add',
          rule: {
            id: 'LOCAL-RULE-03',
            scope: 'global',
            tier: 'SHOULD',
            title: 'Scoped Local Overlays',
            cues: ['DOCS'],
            module: 'local',
            anchor: 'LOCAL-OWN-01',
          },
        },
        { op: 'disable', id: 'BASE-TS-01', reason: 'Replaced by stricter project check' },
      ],
      scope: 'global',
      digest: { enabled: true, verbatimIds: [] },
    },
  };

  const sources = loadContextSources(dir, settings);
  assert.ok(sources);

  const evaluation = evaluateRuleRegistry(sources, settings.rules);
  assert.equal(evaluation.findings.length, 0);
  assert.deepEqual(
    evaluation.registry?.rules.map((r) => `${r.id}:${r.tier}`),
    ['BASE-MOD-02:MUST', 'LOCAL-RULE-03:SHOULD'],
  );

  const digest = renderRuleDigest(sources, settings.rules);
  assert.match(digest, /`BASE-MOD-02` \(MUST;/);
  assert.match(digest, /`LOCAL-RULE-03` \(SHOULD;/);
  assert.doesNotMatch(digest, /BASE-TS-01/);

  const resolved = await resolveContextRule({
    rootDir: dir,
    settings,
    rfcScoreRef: 'v2.42',
    requestedId: 'LOCAL-RULE-03',
  });
  assert.equal(resolved.ok, true);
  assert.match(resolved.rawText ?? '', /Always keep workspace overlays scoped cleanly/);
});

test('supports extends + patches without local registryPath and reports unknown patch targets', async () => {
  const dir = setupWorkspace({
    '.ai/core.md': '# Core\n',
    '.ai/modules/contracts.md': BASE_MOD,
    'base-rules.json': JSON.stringify({
      schemaVersion: '1.0',
      rules: [
        {
          id: 'BASE-TS-01',
          scope: 'global',
          tier: 'MUST',
          title: 'Strict Typed Baseline',
          cues: ['ALWAYS'],
          module: 'contracts',
          anchor: 'RFC-001-TS-NO-ANY',
        },
      ],
    }),
    'build-once-spa.config.json': JSON.stringify({
      aiContext: {
        rules: {
          extends: ['base-rules.json'],
          patches: [
            { op: 'override', id: 'BASE-TS-01', changes: { title: 'Custom Title' } },
          ],
        },
      },
    }),
  });

  const loaded = await loadGovernanceConfig(dir);
  assert.equal(loaded.config.aiContext.rules.digest.enabled, true);

  const sources = loadContextSources(dir, loaded.config.aiContext);
  assert.ok(sources);
  const okEval = evaluateRuleRegistry(sources, loaded.config.aiContext.rules);
  assert.equal(okEval.findings.length, 0);
  assert.equal(okEval.registry?.rules[0]?.title, 'Custom Title');

  const badSettings: AiContextSettings = {
    ...loaded.config.aiContext,
    rules: {
      ...loaded.config.aiContext.rules,
      patches: [{ op: 'disable', id: 'DOES-NOT-EXIST' }],
    },
  };
  const badEval = evaluateRuleRegistry(sources, badSettings.rules);
  assert.equal(badEval.registry, null);
  assert.equal(badEval.findings[0]?.code, 'rule-patch-unknown');
});
