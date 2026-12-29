import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { buildOnceSpaVitePlugin } from '@build-once-spa/vite';

export default defineConfig({
  plugins: [
    vue(),
    buildOnceSpaVitePlugin({
      appShell: { title: 'template-spa-vue' },
    }),
  ],
});
