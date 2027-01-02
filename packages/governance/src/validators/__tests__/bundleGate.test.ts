import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { evaluateBundleGate } from '../bundleGate.ts';

describe('evaluateBundleGate', () => {
  it('passes under budget, ignores dynamic import() lazy chunks, and validates modulepreload', async () => {
    const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'bosp-bundle-pass-'));
    try {
      await fs.mkdir(path.join(tmp, 'dist', 'assets'), { recursive: true });
      await fs.writeFile(
        path.join(tmp, 'dist', 'index.html'),
        '<link rel="modulepreload" href="assets/core-runtime-abc.js"><script type="module" src="assets/app-123.js"></script>',
      );
      await fs.writeFile(
        path.join(tmp, 'dist', 'assets', 'app-123.js'),
        'import { boot } from "./core-runtime-abc.js"; export const run = () => { boot(); return import("./player-xyz.js"); };',
      );
      await fs.writeFile(path.join(tmp, 'dist', 'assets', 'core-runtime-abc.js'), 'export const boot = () => 1;');
      await fs.writeFile(path.join(tmp, 'dist', 'assets', 'player-xyz.js'), 'export const player = () => "shaka";');
      await fs.writeFile(
        path.join(tmp, 'dist', 'bundle-manifest.json'),
        JSON.stringify({
          entry: 'assets/app-123.js',
          chunks: [
            {
              fileName: 'assets/app-123.js',
              isEntry: true,
              imports: ['assets/core-runtime-abc.js'],
              dynamicImports: ['assets/player-xyz.js'],
              moduleIds: ['apps/workbench/main.ts'],
            },
            {
              fileName: 'assets/core-runtime-abc.js',
              imports: [],
              moduleIds: ['packages/core/src/index.ts'],
            },
            {
              fileName: 'assets/player-xyz.js',
              imports: [],
              moduleIds: ['packages/playback-driver-shaka/src/index.ts'],
            },
          ],
        }),
      );

      const report = await evaluateBundleGate({
        rootDir: tmp,
        maxEagerGzipKb: 55,
        forbidEager: ['playback-driver-shaka'],
        requirePreload: ['core-runtime'],
      });
      assert.equal(report.ok, true);
      assert.equal(report.violations.length, 0);
      assert.equal(report.eagerChunks.length, 2);
    } finally {
      await fs.rm(tmp, { recursive: true, force: true });
    }
  });

  it('fails when budget exceeded, forbidden module enters eager chunk, or modulepreload is missing', async () => {
    const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'bosp-bundle-fail-'));
    try {
      await fs.mkdir(path.join(tmp, 'dist', 'assets'), { recursive: true });
      await fs.writeFile(path.join(tmp, 'dist', 'index.html'), '<script type="module" src="assets/app-123.js"></script>');
      await fs.writeFile(path.join(tmp, 'dist', 'assets', 'app-123.js'), 'export const x = ' + JSON.stringify('a'.repeat(2048)) + ';');
      await fs.writeFile(
        path.join(tmp, 'dist', 'bundle-manifest.json'),
        JSON.stringify({
          entry: 'assets/app-123.js',
          chunks: [{
            fileName: 'assets/app-123.js',
            isEntry: true,
            imports: [],
            moduleIds: ['packages/ui-player/src/index.ts'],
          }],
        }),
      );

      const report = await evaluateBundleGate({
        rootDir: tmp,
        maxEagerGzipKb: 0.01,
        forbidEager: ['packages/ui-player'],
        requirePreload: ['core-runtime'],
      });
      assert.equal(report.ok, false);
      assert.equal(report.violations.length, 3);
    } finally {
      await fs.rm(tmp, { recursive: true, force: true });
    }
  });
});
