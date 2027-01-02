import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  ComposeConfigError,
  DEFAULT_AI_CONTEXT_COMPOSE_CONFIG,
  readRawComposeConfig,
  resolveComposeConfig,
} from '../composeConfig.ts';

describe('composeConfig', () => {
  it('applies defaults outside repo and follows CLI > override > config > bundle > defaults precedence', () => {
    const repoDir = '/tmp/example-compose-repo';
    const def = resolveComposeConfig({ rootDir: repoDir });
    assert.equal(def.outputConfiguredExplicitly, false);
    assert.equal(def.output.startsWith(repoDir), false);
    assert.equal(def.manifest, `${def.output.slice(0, -3)}.manifest.json`);
    assert.equal(def.title, DEFAULT_AI_CONTEXT_COMPOSE_CONFIG.title);

    const prec = resolveComposeConfig({
      rootDir: repoDir,
      bundleFallback: {
        output: 'dist/b.md',
        header: 'b-hdr',
        title: 'BundleTitle',
        sections: [{ kind: 'file', path: 'a.md' }],
      },
      rawCompose: { title: 'ConfigTitle', output: 'out/cfg.md', resolveRfcManifest: false },
      override: { title: 'OverrideTitle' },
      outFlag: 'cli/final.md',
    });
    assert.equal(prec.output, path.resolve(repoDir, 'cli/final.md'));
    assert.equal(prec.title, 'OverrideTitle');
    assert.equal(prec.header, 'b-hdr');
    assert.equal(prec.sections.length, 1);
    assert.equal(prec.resolveRfcManifest, false);
  });

  it('rejects invalid compose config keys, invalid section specs, and empty flags with ComposeConfigError', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'compose-cfg-'));
    try {
      const cfgPath = path.join(dir, 'build-once-spa.config.json');
      fs.writeFileSync(cfgPath, JSON.stringify({ aiContext: { compose: { unknownKey: true } } }), 'utf8');
      await assert.rejects(() => readRawComposeConfig(cfgPath), ComposeConfigError);
      fs.writeFileSync(cfgPath, JSON.stringify({ aiContext: { compose: { resolveRegistryRules: 'yes' } } }), 'utf8');
      await assert.rejects(() => readRawComposeConfig(cfgPath), ComposeConfigError);
      assert.throws(() => resolveComposeConfig({ rootDir: dir, outFlag: '  ' }), ComposeConfigError);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
