import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parsePackageManifest } from '../manifestParser.ts';

describe('npm-publisher manifestParser', () => {
  it('parses typed package manifest fields and rejects non-object JSON', () => {
    assert.equal(parsePackageManifest('[]'), null);
    assert.equal(parsePackageManifest('"str"'), null);

    const parsed = parsePackageManifest(JSON.stringify({
      name: '@openclient/ui',
      version: '0.2.0',
      private: false,
      main: './dist/index.js',
      types: './dist/index.d.ts',
      exports: { '.': './dist/index.js' },
      files: ['dist', 42],
      license: 'MIT',
      dependencies: { a: '^1.0.0', bad: 123 },
      peerDependencies: { b: '^2.0.0' },
      publishConfig: {
        access: 'public',
        registry: 'https://registry.npmjs.org/',
        tag: 'next',
        provenance: false,
      },
    }));

    assert.ok(parsed);
    assert.equal(parsed.name, '@openclient/ui');
    assert.deepEqual(parsed.files, ['dist']);
    assert.deepEqual(parsed.dependencies, { a: '^1.0.0' });
    assert.equal(parsed.publishConfig?.tag, 'next');
    assert.equal(parsed.publishConfig?.provenance, false);
  });
});
