import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

import { stampVersionManifest } from '@build-once-spa/deploy-cli';
import { buildOnceSpaVitePlugin } from '@build-once-spa/vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
let resolvedOutDir = path.join(__dirname, 'dist');

export default defineConfig({
  plugins: [
    buildOnceSpaVitePlugin({
      appShell: {
        mode: 'delayed',
        rootSelector: '#bio-root',
        label: 'WebGL Bio-Imaging & 2-Bit Genetic Codec Workbench',
        delayMs: 180,
        accentColor: '#38bdf8',
        styleId: 'demo-critical-css',
        themeStorageKey: 'bos-demo-theme',
      },
    }),
    {
      name: 'stamp-bio-imaging-version-manifest',
      configResolved(config) {
        resolvedOutDir = path.resolve(config.root, config.build.outDir);
      },
      async closeBundle() {
        await fs.writeFile(path.join(resolvedOutDir, '.nojekyll'), '', 'utf8');
        await stampVersionManifest(resolvedOutDir, {
          commitSha: process.env['GITHUB_SHA'] || 'local-bio-sha',
          ref: process.env['GITHUB_REF_NAME'] || 'main',
          appName: 'build-once-spa-bio-imaging',
        });
      },
    },
  ],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      output: {
        entryFileNames: 'assets/bio-imaging.[hash].js',
        chunkFileNames: 'assets/[name].[hash].js',
        assetFileNames: 'assets/[name].[hash][extname]',
      },
    },
  },
});
