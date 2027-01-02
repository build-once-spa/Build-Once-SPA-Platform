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
        rootSelector: '#portal-root',
        label: 'Regulated Clinical & GovCloud Enclave Portal',
        delayMs: 180,
        accentColor: '#38d9f5',
        styleId: 'demo-critical-css',
        themeStorageKey: 'bos-demo-theme',
      },
    }),
    {
      name: 'stamp-clinical-version-manifest',
      configResolved(config) {
        resolvedOutDir = path.resolve(config.root, config.build.outDir);
      },
      async closeBundle() {
        await fs.writeFile(path.join(resolvedOutDir, '.nojekyll'), '', 'utf8');
        await stampVersionManifest(resolvedOutDir, {
          commitSha: process.env['GITHUB_SHA'] || 'local-portal-sha',
          ref: process.env['GITHUB_REF_NAME'] || 'main',
          appName: 'build-once-spa-clinical-portal',
        });
      },
    },
  ],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      output: {
        entryFileNames: 'assets/clinical-portal.[hash].js',
        chunkFileNames: 'assets/[name].[hash].js',
        assetFileNames: 'assets/[name].[hash][extname]',
      },
    },
  },
});
