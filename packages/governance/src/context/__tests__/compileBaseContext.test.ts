import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { compileBaseContextFromManifest, type RfcManifestInput } from '../compileBaseContext.ts';

const sampleManifest = (): RfcManifestInput => ({
  version: 'v2.54',
  rules: [
    {
      id: 'RFC-001-TS-NO-ANY',
      rfc: 'RFC-001',
      title: 'Forbid explicit TypeScript any keyword',
      tier: 'MUST',
      why: 'Explicit any disables type checks.',
      fixSuggestion: 'Use unknown + type guard.',
    },
    {
      id: 'RFC-004-CUSTOM-MOD',
      rfc: 'RFC-004',
      title: 'Custom override module and cues',
      tier: 'SHOULD',
      baseContextModule: 'docs-tooling',
      cues: ['DOCS', 'PRE-PR'],
      aliases: ['CUSTOM-ALIAS-01'],
    },
    {
      id: 'RFC-001-OLD-DEPRECATED',
      rfc: 'RFC-001',
      title: 'Deprecated rule should be skipped',
      tier: 'SHOULD',
      deprecated: true,
    },
  ],
});

describe('compileBaseContextFromManifest', () => {
  it('compiles deterministic registry, anchored modules, and manifest sha256 in dry-run', () => {
    const first = compileBaseContextFromManifest({ manifest: sampleManifest(), dryRun: true });
    const second = compileBaseContextFromManifest({ manifest: sampleManifest(), dryRun: true });

    assert.equal(first.written, false);
    assert.equal(first.version, 'v2.54');
    assert.equal(first.ruleCount, 2);
    assert.equal(first.sha256, second.sha256);
    assert.deepEqual(first.registry.rules.map((r) => r.id), ['RFC-001-TS-NO-ANY', 'RFC-004-CUSTOM-MOD']);
    assert.equal(first.registry.rules[1]?.module, 'docs-tooling');
    assert.deepEqual(first.registry.rules[1]?.cues, ['DOCS', 'PRE-PR']);
  });

  it('writes files to outDir and preserves existing core.md', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'compile-base-'));
    try {
      fs.writeFileSync(path.join(dir, 'core.md'), '# Custom Core\n');
      const res = compileBaseContextFromManifest({ manifest: sampleManifest(), outDir: dir });

      assert.equal(res.written, true);
      assert.equal(fs.readFileSync(path.join(dir, 'core.md'), 'utf8'), '# Custom Core\n');
      assert.equal(fs.existsSync(path.join(dir, 'manifest.json')), true);
      assert.equal(fs.existsSync(path.join(dir, 'rules/registry.json')), true);
      const eng = fs.readFileSync(path.join(dir, 'modules/engineering-contracts.md'), 'utf8');
      assert.match(eng, /<!-- rule:RFC-001-TS-NO-ANY -->/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
