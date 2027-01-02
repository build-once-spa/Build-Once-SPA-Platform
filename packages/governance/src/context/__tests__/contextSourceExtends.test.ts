import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { DEFAULT_AI_CONTEXT_CONFIG } from '#config/defaults/governanceDefaults.ts';
import { composeContextSources, readExtendedPacks } from '../contextSourceExtends.ts';

describe('contextSourceExtends', () => {
  it('detects duplicate and missing extended packs and composes packs cleanly', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-ctx-ext-'));
    try {
      const baseDir = path.join(dir, 'base');
      fs.mkdirSync(baseDir, { recursive: true });
      fs.writeFileSync(path.join(baseDir, 'core.md'), '# Base\n');

      const settings = { ...DEFAULT_AI_CONTEXT_CONFIG, extends: ['base', 'base', 'missing-pack'] };
      const res = readExtendedPacks(dir, settings, (d) =>
        fs.existsSync(path.join(d, 'core.md'))
          ? {
            dir: d,
            core: fs.readFileSync(path.join(d, 'core.md'), 'utf8'),
            modules: [{
              name: 'b',
              description: 'db',
              body: 'b',
            }],
            environment: [],
          }
          : null,
      );
      assert.equal(res.packs.length, 1);
      assert.ok(res.findings.some((f) => f.code === 'extends-duplicate'));
      assert.ok(res.findings.some((f) => f.code === 'extends-missing'));

      const composed = composeContextSources(
        res.packs,
        {
          dir,
          core: '# Local',
          modules: [{
            name: 'a',
            description: 'da',
            body: 'a',
          }],
          environment: [{ text: 'f1', verifiedAt: null }],
        },
        undefined,
        [],
      );
      assert.match(composed.core, /# Base\n\n# Local/);
      assert.deepEqual(composed.modules.map((m) => m.name), ['a', 'b']);

      const deduped = composeContextSources(
        res.packs,
        {
          dir,
          core: '# Base\n\n# Local',
          modules: [],
          environment: [],
        },
        undefined,
        [],
        { dedupeInheritedCore: true },
      );
      assert.match(deduped.core, /<!-- extends: base \(core deduped\) -->/);
      assert.doesNotMatch(deduped.core, /# Base/);
      assert.match(deduped.core, /# Local/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
