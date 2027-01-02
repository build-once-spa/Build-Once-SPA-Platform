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
        rootSelector: '#mission-root',
        label: 'Air-Gapped Mission & FMV Telemetry Console',
        delayMs: 180,
        accentColor: '#38d9f5',
        styleId: 'demo-critical-css',
        themeStorageKey: 'bos-demo-theme',
      },
    }),
    {
      name: 'stamp-mission-version-manifest',
      configResolved(config) {
        resolvedOutDir = path.resolve(config.root, config.build.outDir);
      },
      async closeBundle() {
        await stampVersionManifest(resolvedOutDir, {
          commitSha: process.env['GITHUB_SHA'] || 'local-mission-sha',
          ref: process.env['GITHUB_REF_NAME'] || 'main',
          appName: 'build-once-spa-mission-console',
        });
      },
    },
  ],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      output: {
        entryFileNames: 'assets/mission-console.[hash].js',
        chunkFileNames: 'assets/[name].[hash].js',
        assetFileNames: 'assets/[name].[hash][extname]',
      },
    },
  },
});
