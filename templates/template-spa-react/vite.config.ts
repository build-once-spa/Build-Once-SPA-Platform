import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { buildOnceSpaVitePlugin } from '@build-once-spa/vite';

export default defineConfig({
  plugins: [
    react(),
    buildOnceSpaVitePlugin({
      appShell: { title: 'template-spa-react' },
    }),
  ],
});
