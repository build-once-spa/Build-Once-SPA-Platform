import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadGovernanceConfig } from '@build-once-spa/governance/config';
import {
  evaluateRuleRegistry,
  loadExtendedContextSources,
  renderContextBody,
  renderForKind,
} from '@build-once-spa/governance/context';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const BASE_PACK = path.join(ROOT, 'packages', 'agentic', 'base-context');

function markdownLines(files: readonly string[]): Map<string, string> {
  const lines = new Map<string, string>();
  for (const file of files) {
    for (const raw of fs.readFileSync(file, 'utf8').split('\n')) {
      const normalized = raw.trim().replace(/\s+/g, ' ');
      if (normalized.length >= 40) lines.set(normalized, file);
    }
  }
  return lines;
}

function packContentFiles(): string[] {
  return [
    path.join(BASE_PACK, 'core.md'),
    ...fs
      .readdirSync(path.join(BASE_PACK, 'modules'))
      .filter((name) => name.endsWith('.md'))
      .sort()
      .map((name) => path.join(BASE_PACK, 'modules', name)),
  ];
}

function overlayFiles(): string[] {
  return [
    path.join(ROOT, '.ai', 'core.md'),
    ...fs
      .readdirSync(path.join(ROOT, '.ai', 'modules'))
      .filter((name) => name.endsWith('.md'))
      .sort()
      .map((name) => path.join(ROOT, '.ai', 'modules', name)),
  ];
}

describe('platform repo base pack composition', () => {
  it('should configure aiContext.extends and compose the base pack before local sources', async () => {
    const loaded = await loadGovernanceConfig(ROOT);
    assert.deepEqual(loaded.config.aiContext.extends, ['packages/agentic/base-context']);

    const { sources, findings } = loadExtendedContextSources(ROOT, loaded.config.aiContext);
    assert.deepEqual(findings, []);
    assert.ok(sources);

    const baseCore = fs.readFileSync(path.join(BASE_PACK, 'core.md'), 'utf8').trimEnd();
    const localCore = fs.readFileSync(path.join(ROOT, '.ai', 'core.md'), 'utf8').trimEnd();
    assert.equal(sources.core, `${baseCore}\n\n${localCore}\n`);
    assert.equal(sources.core.indexOf('# Shared Engineering & Agent Baseline') < sources.core.indexOf('# AGENTS.md — Build-Once SPA Platform'), true);

    const names = sources.modules.map((module) => module.name);
    for (const expected of [
      'collaboration-worklog',
      'docs-tooling',
      'engineering-contracts',
      'context-pack',
    ]) {
      assert.ok(names.includes(expected), `composed modules should include ${expected}`);
    }
    assert.ok(sources.environment.length > 0, 'local environment facts should still compose');
  });

  it('should keep generated adapters byte-identical to composed output within the 16,384 B budget', async () => {
    const loaded = await loadGovernanceConfig(ROOT);
    const { sources } = loadExtendedContextSources(ROOT, loaded.config.aiContext);
    assert.ok(sources);

    const agents = fs.readFileSync(path.join(ROOT, 'AGENTS.md'), 'utf8');
    assert.equal(agents, fs.readFileSync(path.join(ROOT, 'CLAUDE.md'), 'utf8'));
    assert.equal(agents, fs.readFileSync(path.join(ROOT, 'GEMINI.md'), 'utf8'));
    const pin = /<!-- rfc-pin: manifest=(\S+) -->/.exec(agents)?.[1];
    assert.ok(pin, 'generated adapter must contain an RFC pin');

    const body = renderContextBody(sources, { manifestVersion: pin, rfcs: [] }, loaded.config.aiContext.rules);
    assert.equal(renderForKind('agents-md', body), agents);
    assert.ok(Buffer.byteLength(agents, 'utf8') <= loaded.config.aiContext.budgets.alwaysLoadedBytes);
    assert.ok(sources.modules.some((module) => module.name === 'engineering-contracts'));
  });

  it('should not duplicate long rule lines between the base pack and local overlay', () => {
    const base = markdownLines(packContentFiles());
    const overlay = markdownLines(overlayFiles());
    const collisions = [...overlay.keys()].filter((line) => base.has(line)).map((line) => `${overlay.get(line)} :: ${line}`);
    assert.deepEqual(collisions, []);
  });

  it('should validate anchors and render digests against composed base and overlay modules', async () => {
    const loaded = await loadGovernanceConfig(ROOT);
    assert.ok(loaded.config.aiContext);

    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'base-context-registry-'));
    try {
      const registryPath = path.join(tempDir, 'registry.json');
      fs.writeFileSync(
        registryPath,
        JSON.stringify({
          schemaVersion: '1.0',
          rules: [
            {
              id: 'BASE-TEST-01',
              scope: 'global',
              tier: 'MUST',
              title: 'Base anchored rule',
              cues: ['ALWAYS'],
              module: 'engineering-contracts',
              anchor: 'RFC-001-TS-NO-ANY',
            },
          ],
        }),
      );
      const rules = {
        registryPath,
        scope: 'global' as const,
        digest: { enabled: true, verbatimIds: [] },
      };
      const { sources, findings } = loadExtendedContextSources(ROOT, { ...loaded.config.aiContext, rules });
      assert.deepEqual(findings, []);
      assert.ok(sources);
      const evaluation = evaluateRuleRegistry(sources, rules);
      assert.deepEqual(evaluation.findings, []);
      assert.equal(evaluation.registry?.rules[0]?.id, 'BASE-TEST-01');

      const body = renderContextBody(sources, { manifestVersion: 'v9.9', rfcs: [] }, rules);
      assert.match(body, /Rule digest \(global; resolve before acting\)/);
      assert.match(body, /BASE-TEST-01/);
      assert.match(body, /Base anchored rule/);
    } finally {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('should enforce the 8,192 B workspace budget with the shared base core plus remainders', () => {
    const baseCore = fs.readFileSync(path.join(BASE_PACK, 'core.md'), 'utf8').trimEnd();
    const pin = { manifestVersion: 'v9.9', rfcs: [] };
    const emptyOverhead = Buffer.byteLength(renderContextBody({
      core: '',
      modules: [],
      environment: [],
    }, pin, undefined), 'utf8');
    const room = 8192 - Buffer.byteLength(baseCore, 'utf8') - emptyOverhead - 2;
    assert.ok(room > 4000, `base core must leave workspace overlay room (got ${room} B)`);

    const fits = `${baseCore}\n\n${'x'.repeat(room)}\n`;
    const fittedBytes = Buffer.byteLength(renderContextBody({
      core: fits,
      modules: [],
      environment: [],
    }, pin, undefined), 'utf8');
    assert.ok(fittedBytes <= 8192, `fitted workspace render ${fittedBytes} B should stay within 8,192 B`);
  });
});
