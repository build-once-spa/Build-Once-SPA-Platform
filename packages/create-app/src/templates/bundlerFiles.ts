import { SPA_BUNDLER } from '#create-app/config';
import type { PlannedFile, ResolvedScaffoldConfig } from '#create-app/types';

const buildViteConfig = (config: ResolvedScaffoldConfig): string => {
  if (config.framework === 'react') {
    return `import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { buildOnceSpaVitePlugin } from '@build-once-spa/vite';

export default defineConfig({
  plugins: [
    react(),
    buildOnceSpaVitePlugin({
      appShell: { title: '${config.appName}' },
    }),
  ],
});
`;
  }

  if (config.framework === 'vue') {
    return `import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { buildOnceSpaVitePlugin } from '@build-once-spa/vite';

export default defineConfig({
  plugins: [
    vue(),
    buildOnceSpaVitePlugin({
      appShell: { title: '${config.appName}' },
    }),
  ],
});
`;
  }

  return `import { defineConfig } from 'vite';
import { buildOnceSpaVitePlugin } from '@build-once-spa/vite';

export default defineConfig({
  plugins: [
    buildOnceSpaVitePlugin({
      appShell: { title: '${config.appName}' },
    }),
  ],
});
`;
};

const buildWebpackConfig = (config: ResolvedScaffoldConfig): string => {
  const entry = config.framework === 'react' ? './src/main.tsx' : './src/main.ts';
  const vueRule =
    config.framework === 'vue'
      ? `      { test: /\\.vue$/, loader: 'vue-loader' },\n`
      : '';
  const vueImport =
    config.framework === 'vue' ? `import { VueLoaderPlugin } from 'vue-loader';\n` : '';
  const vuePlugin = config.framework === 'vue' ? `    new VueLoaderPlugin(),\n` : '';

  return `import path from 'node:path';
import { fileURLToPath } from 'node:url';
import HtmlWebpackPlugin from 'html-webpack-plugin';
import { BuildOnceSpaWebpackPlugin } from '@build-once-spa/webpack';
${vueImport}
const dirname = path.dirname(fileURLToPath(import.meta.url));

export default {
  entry: '${entry}',
  output: {
    path: path.resolve(dirname, 'dist'),
    filename: 'assets/[name].[contenthash].js',
    clean: true,
  },
  resolve: {
    extensions: ['.ts', '.tsx', '.js', '.vue'],
  },
  module: {
    rules: [
${vueRule}      {
        test: /\\.tsx?$/,
        loader: 'ts-loader',
        options: { transpileOnly: true },
        exclude: /node_modules/,
      },
      { test: /\\.css$/, use: ['style-loader', 'css-loader'] },
    ],
  },
  plugins: [
${vuePlugin}    new HtmlWebpackPlugin({ template: './index.html' }),
    new BuildOnceSpaWebpackPlugin(),
  ],
};
`;
};

/** Generates bundler configuration files (`vite.config.ts` or `webpack.config.mjs`). */
export const buildBundlerFiles = (config: ResolvedScaffoldConfig): PlannedFile[] => {
  if (config.bundler === SPA_BUNDLER.VITE) {
    return [{ path: 'vite.config.ts', content: buildViteConfig(config) }];
  }
  if (config.bundler === SPA_BUNDLER.WEBPACK) {
    return [{ path: 'webpack.config.mjs', content: buildWebpackConfig(config) }];
  }
  return [];
};
