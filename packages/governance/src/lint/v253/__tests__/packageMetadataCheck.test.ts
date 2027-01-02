import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { checkPackageMetadataHygiene } from '../packageMetadataCheck.ts';

describe('packageMetadataCheck', () => {
  it('passes when root and publishable workspace manifests satisfy metadata hygiene', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-v253-meta-ok-'));
    try {
      fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({
        name: 'mono',
        private: true,
        type: 'module',
        packageManager: 'npm@11.3.0',
        repository: { type: 'git', url: 'https://github.com/org/repo.git' },
        homepage: 'https://github.com/org/repo#readme',
        bugs: { url: 'https://github.com/org/repo/issues' },
      }));
      const pkg = path.join(dir, 'packages', 'core');
      fs.mkdirSync(pkg, { recursive: true });
      fs.writeFileSync(path.join(pkg, 'package.json'), JSON.stringify({
        name: '@o/core',
        sideEffects: false,
        exports: { '.': { import: './dist/index.js' }, './package.json': './package.json' },
        keywords: ['core'],
        repository: {
          type: 'git',
          url: 'https://github.com/org/repo.git',
          directory: 'packages/core',
        },
        homepage: 'https://github.com/org/repo#readme',
        bugs: { url: 'https://github.com/org/repo/issues' },
      }));

      assert.deepEqual(checkPackageMetadataHygiene(dir, new Set()), []);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('flags missing root ESM fields and missing package sideEffects, ./package.json export, keywords, and links', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-v253-meta-bad-'));
    try {
      fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'mono', private: true }));
      const pkg = path.join(dir, 'packages', 'cli');
      fs.mkdirSync(pkg, { recursive: true });
      fs.writeFileSync(path.join(pkg, 'package.json'), JSON.stringify({
        name: '@o/cli',
        exports: { '.': { import: './dist/index.js' } },
        engines: {},
      }));

      const hits = checkPackageMetadataHygiene(dir, new Set());
      assert.ok(hits.some((h) => h.includes('"type": "module"')));
      assert.ok(hits.some((h) => h.includes('"packageManager"')));
      assert.ok(hits.some((h) => h.includes('./package.json')));
      assert.ok(hits.some((h) => h.includes('"sideEffects"')));
      assert.ok(hits.some((h) => h.includes('repository.directory')));
      assert.ok(hits.some((h) => h.includes('"keywords"')));
      assert.ok(hits.some((h) => h.includes('engines must declare')));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
