import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

import { stampVersionManifest } from '@build-once-spa/deploy-cli';
import { buildOnceSpaVitePlugin } from '@build-once-spa/vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.join(__dirname, 'dist');

export default defineConfig({
  plugins: [
    buildOnceSpaVitePlugin(),
    {
      name: 'stamp-mission-version-manifest',
      async closeBundle() {
        await stampVersionManifest(DIST_DIR, {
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
