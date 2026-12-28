import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  stageManifestWithoutSourceCondition,
  stripSourceConditionFromManifest,
} from '../sourceConditionStripper.ts';

describe('sourceConditionStripper', () => {
  it('strips @openclient/source during staging and restores package.json byte-identically', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'bosp-strip-'));
    try {
      const original = JSON.stringify({
        name: '@openclient/demo',
        version: '1.0.0',
        exports: {
          '.': {
            '@openclient/source': './src/index.ts',
            types: './dist/index.d.ts',
            import: './dist/index.js',
          },
        },
        imports: {
          '#demo/*': {
            '@openclient/source': './src/*.ts',
            default: './dist/*.js',
          },
        },
      }, null, 2) + '\n';

      const manifestPath = path.join(dir, 'package.json');
      await fs.writeFile(manifestPath, original, 'utf8');

      const { strippedJson, changed } = stripSourceConditionFromManifest(original);
      assert.equal(changed, true);
      assert.equal(strippedJson.includes('@openclient/source'), false);

      const staged = await stageManifestWithoutSourceCondition(dir);
      assert.equal(staged.modified, true);
      try {
        const during = await fs.readFile(manifestPath, 'utf8');
        assert.equal(during.includes('@openclient/source'), false);
        assert.equal(during.includes('./dist/index.js'), true);
      } finally {
        await staged.restore();
      }

      const after = await fs.readFile(manifestPath, 'utf8');
      assert.equal(after, original);
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });
});
