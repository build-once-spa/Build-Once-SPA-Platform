import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { collectAllComposeSources, writeFileAtomic } from '../composeSources.ts';

describe('composeSources', () => {
  it('writes files atomically and collects sorted bundle sources', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agentic-compose-src-'));
    try {
      const target = path.join(dir, 'nested', 'out.md');
      writeFileAtomic(target, 'hello\n');
      assert.equal(fs.readFileSync(target, 'utf8'), 'hello\n');

      const sources = collectAllComposeSources(
        dir,
        {
          sourceDir: '.ai',
          coreFile: 'core.md',
          modulesDir: 'modules',
          environmentFile: 'modules/environment.md',
          extends: [],
          targets: [],
          rfc: {},
          rules: {},
          handoff: { path: 'HANDOFF.md', maxEntries: 10 },
        } as never,
        {
          output: path.join(dir, 'composed.md'),
          outputConfiguredExplicitly: true,
          manifest: path.join(dir, 'manifest.json'),
          title: 'Test',
          header: '',
          includeEnvFacts: false,
          resolveRegistryRules: false,
          resolveRfcManifest: false,
          sections: [],
        },
        false,
      );
      assert.deepEqual(sources, []);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
