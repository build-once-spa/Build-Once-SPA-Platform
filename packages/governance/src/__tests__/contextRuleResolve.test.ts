import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { dispatchGovernanceCli } from '../index.ts';
import { cleanup, makeContextRepo } from './contextFixtures.ts';

const noopWarn = (): void => { };
const OPTS = (dir: string) => ({ cwd: dir, serviceOverrides: { warn: noopWarn } });

function writeRuleFixture(dir: string): void {
  fs.mkdirSync(path.join(dir, 'rules'), { recursive: true });
  fs.writeFileSync(
    path.join(dir, 'rules', 'registry.json'),
    JSON.stringify({
      schemaVersion: '1.0',
      version: '1',
      rules: [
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
      ],
    }),
  );
  fs.writeFileSync(path.join(dir, '.ai', 'modules', 'communication-core.md'), '---\ndescription: Comm\n---\n<!-- rule:CORE-TEST-01 -->\n- Core rule text.\n');
  fs.writeFileSync(
    path.join(dir, 'build-once-spa.config.json'),
    JSON.stringify({ aiContext: { rfc: { manifestPath: 'manifest.json' }, rules: { registryPath: 'rules/registry.json' } } }),
  );
}

describe('context rule resolve CLI', () => {
  it('should resolve a registry id, alias, and emit JSON/compact deterministically', async () => {
    const dir = makeContextRepo();
    try {
      writeRuleFixture(dir);
      const id = await dispatchGovernanceCli([
        'context',
        'rule',
        'resolve',
        'CORE-TEST-01',
      ], OPTS(dir));
      assert.equal(id.ok, true);
      assert.match(id.rawText ?? '', /Resolved CORE-TEST-01 \(registry; communication-core#CORE-TEST-01\)/);
      assert.match(id.rawText ?? '', /Core rule text\./);

      const alias = await dispatchGovernanceCli([
        'context',
        'rule',
        'resolve',
        'CORE-OLD-01',
      ], OPTS(dir));
      assert.equal(alias.ok, true);
      assert.match(alias.rawText ?? '', /Resolved CORE-OLD-01 -> CORE-TEST-01/);
      assert.match(alias.rawText ?? '', /Rule alias "CORE-OLD-01" resolves to canonical rule "CORE-TEST-01"/);

      const json = await dispatchGovernanceCli([
        'context',
        'rule',
        'resolve',
        'CORE-TEST-01',
        '--json',
      ], OPTS(dir));
      assert.equal(json.rawText, undefined);
      const data = json.body.data as { canonicalId: string; source: string; text: string } | undefined;
      assert.equal(data?.canonicalId, 'CORE-TEST-01');
      assert.equal(data?.source, 'registry');
      assert.match(data?.text ?? '', /Core rule text\./);

      const compact = await dispatchGovernanceCli([
        'context',
        'rule',
        'resolve',
        'CORE-TEST-01',
        '--compact',
      ], OPTS(dir));
      assert.equal(compact.rawText, 'RESOLVED CORE-TEST-01 (registry; communication-core#CORE-TEST-01) — Core test rule');
    } finally {
      cleanup(dir);
    }
  });

  it('should return exit 1 for unknown/dangling ids and exit 2 for usage/config errors', async () => {
    const dir = makeContextRepo();
    try {
      writeRuleFixture(dir);
      const unknown = await dispatchGovernanceCli([
        'context',
        'rule',
        'resolve',
        'CORE-NOPE',
      ], OPTS(dir));
      assert.equal(unknown.ok, false);
      assert.equal(unknown.exitCode, 1);

      const missingId = await dispatchGovernanceCli(['context', 'rule', 'resolve'], OPTS(dir));
      assert.equal(missingId.exitCode, 2);

      fs.writeFileSync(path.join(dir, 'build-once-spa.config.json'), JSON.stringify({ aiContext: { rfc: { manifestPath: 'manifest.json' } } }));
      const unconfigured = await dispatchGovernanceCli([
        'context',
        'rule',
        'resolve',
        'CORE-TEST-01',
      ], OPTS(dir));
      assert.equal(unconfigured.exitCode, 2);

      fs.writeFileSync(path.join(dir, 'build-once-spa.config.json'), JSON.stringify({ aiContext: { rfc: { manifestPath: 'manifest.json' }, rules: { registryPath: 'rules/registry.json' } } }));
      fs.writeFileSync(path.join(dir, 'rules', 'registry.json'), '{invalid');
      const invalidRegistry = await dispatchGovernanceCli([
        'context',
        'rule',
        'resolve',
        'CORE-TEST-01',
      ], OPTS(dir));
      assert.equal(invalidRegistry.ok, false);
      assert.equal(invalidRegistry.exitCode, 1);
    } finally {
      cleanup(dir);
    }
  });

  it('should resolve pinned manifest RFC ids offline from a local manifest source', async () => {
    const dir = makeContextRepo();
    try {
      fs.writeFileSync(
        path.join(dir, 'manifest.json'),
        JSON.stringify({
          schemaVersion: '1.0',
          version: 'v9.9',
          name: 'fixture',
          rules: [
            {
              id: 'RFC-TEST-001', rfc: 'RFC-001', section: '§1', title: 'Manifest test rule', tier: 'MUST', weight: 1,
              engine: 'semantic', appliesTo: ['**/*'], rubric: 'RUBRIC TEXT', why: 'WHY TEXT', fixSuggestion: 'FIX TEXT',
              docUrl: 'https://example.test/doc',
            },
          ],
        }),
      );
      fs.writeFileSync(path.join(dir, 'build-once-spa.config.json'), JSON.stringify({ aiContext: { rfc: { manifestPath: 'manifest.json' } } }));
      const resolved = await dispatchGovernanceCli([
        'context',
        'rule',
        'resolve',
        'RFC-TEST-001',
      ], OPTS(dir));
      assert.equal(resolved.ok, true);
      assert.match(resolved.rawText ?? '', /Resolved RFC-TEST-001 \(manifest; pinned manifest\)/);
      assert.match(resolved.rawText ?? '', /RUBRIC TEXT/);
      assert.match(resolved.rawText ?? '', /Fix: FIX TEXT/);

      const unknown = await dispatchGovernanceCli([
        'context',
        'rule',
        'resolve',
        'RFC-NOPE',
      ], OPTS(dir));
      assert.equal(unknown.ok, false);
      assert.equal(unknown.exitCode, 1);
    } finally {
      cleanup(dir);
    }
  });
});
