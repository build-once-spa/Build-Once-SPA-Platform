import { SCAFFOLD_FILE_PATHS } from '#create-app/config';
import type { PlannedFile, ResolvedScaffoldConfig } from '#create-app/types';

const SHARED_CSS = `:root {
  color-scheme: light dark;
  font-family: system-ui, -apple-system, sans-serif;
}

body {
  margin: 0;
  padding: 2rem;
}

.spa-shell {
  max-width: 48rem;
  margin: 0 auto;
}

.spa-nav {
  display: flex;
  gap: 1rem;
  margin-bottom: 1.5rem;
}
`;

/** Generates thin Vue 3 SPA source files wired to `@build-once-spa/vue` and `@build-once-spa/client-router`. */
export const buildVueFiles = (config: ResolvedScaffoldConfig): PlannedFile[] => {
  const indexHtml = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${config.appName}</title>
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>
`;

  const mainTs = `import { createApp } from 'vue';
import { setWebpackPublicPath } from '@build-once-spa/runtime-base-path';
import { createRuntimeBasePathPlugin } from '@build-once-spa/vue';
import App from './App.vue';
import './styles.css';

setWebpackPublicPath();

const app = createApp(App);
app.use(createRuntimeBasePathPlugin());
app.mount('#app');
`;

  const appVue = `<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';
import { createClientRouter } from '@build-once-spa/client-router';
import { useRuntimeBasePath } from '@build-once-spa/vue';

const { basePath } = useRuntimeBasePath();
const router = createClientRouter({
  routes: [
    { path: '/', title: 'Home' },
    { path: '/about', title: 'About' },
  ],
});

const routePath = ref(router.getLocation().appPath);
let unsubscribe: (() => void) | undefined;

onMounted(() => {
  unsubscribe = router.subscribe((loc) => {
    routePath.value = loc.appPath;
  });
});

onUnmounted(() => {
  unsubscribe?.();
});
</script>

<template>
  <main class="spa-shell">
    <h1>${config.appName}</h1>
    <p>Runtime base path: <code>{{ basePath || '/' }}</code></p>
    <nav class="spa-nav">
      <a :href="router.href('/')" @click.prevent="router.navigate('/')">Home</a>
      <a :href="router.href('/about')" @click.prevent="router.navigate('/about')">About</a>
    </nav>
    <section>
      <h2>Route: {{ routePath }}</h2>
    </section>
  </main>
</template>
`;

  const shimsVue = `declare module '*.vue' {
  import type { DefineComponent } from 'vue';
  const component: DefineComponent<Record<string, never>, Record<string, never>, unknown>;
  export default component;
}
`;

  const unitTest = `import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { resolveBasePath } from '@build-once-spa/runtime-base-path';

describe('${config.appName} runtime base path', () => {
  it('resolves subpath mounts deterministically', () => {
    assert.equal(resolveBasePath({ pathname: '/previews/pr-1/about' }), '/previews/pr-1');
  });
});
`;

  return [
    { path: 'index.html', content: indexHtml },
    { path: 'src/App.vue', content: appVue },
    { path: SCAFFOLD_FILE_PATHS.APP_TEST, content: unitTest },
    { path: 'src/main.ts', content: mainTs },
    { path: 'src/shims-vue.d.ts', content: shimsVue },
    { path: SCAFFOLD_FILE_PATHS.STYLES_CSS, content: SHARED_CSS },
  ];
};
