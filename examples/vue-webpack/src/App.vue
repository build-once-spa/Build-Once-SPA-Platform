<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useRuntimeBasePath } from '@build-once-spa/vue';

const VUE_DEMO_CSS = `
  :root { color-scheme: dark; --bg: #0b0c10; --surface: #13161f; --surface-alt: #181c27; --text: #f5f7fa; --muted: #98a2b3; --accent: #e5a93c; --border: rgba(255,255,255,0.14); }
  :root[data-theme="light"] { color-scheme: light; --bg: #f8fafc; --surface: #ffffff; --surface-alt: #f1f5f9; --text: #0f172a; --muted: #475569; --accent: #b45309; --border: rgba(15,23,42,0.16); }
  *, *::before, *::after { box-sizing: border-box; }
  body { margin: 0; background: var(--bg); color: var(--text); font-family: Inter, system-ui, -apple-system, sans-serif; line-height: 1.55; }
  .skip-link { position: absolute; left: -9999px; top: 0; background: var(--accent); color: #0b0c10; padding: 0.6rem 1rem; font-weight: 700; z-index: 200; }
  .skip-link:focus { left: 1rem; top: 1rem; border-radius: 8px; }
  .demo-shell { width: min(960px, 100% - 2rem); margin-inline: auto; padding-block: 1.5rem 3rem; display: grid; gap: 1.25rem; }
  .demo-header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.75rem; padding: 0.85rem 1.1rem; border-radius: 14px; background: var(--surface); border: 1px solid var(--border); }
  .demo-brand { display: inline-flex; align-items: center; gap: 0.6rem; font-weight: 700; color: var(--text); text-decoration: none; }
  .demo-nav { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
  .demo-nav a, .demo-btn { display: inline-flex; align-items: center; min-height: 44px; padding: 0.45rem 0.9rem; border-radius: 10px; border: 1px solid var(--border); background: var(--surface-alt); color: var(--text); text-decoration: none; font: 600 0.88rem/1 inherit; cursor: pointer; }
  .demo-nav a[aria-current="page"] { border-color: var(--accent); color: var(--accent); }
  .demo-card { padding: 1.25rem; border-radius: 14px; background: var(--surface); border: 1px solid var(--border); display: grid; gap: 0.85rem; }
  .demo-card h1 { margin: 0; font-size: clamp(1.35rem, 2.8vw, 1.85rem); }
  .demo-card p { margin: 0; color: var(--muted); }
  .demo-pre { margin: 0; padding: 0.9rem; border-radius: 10px; background: var(--surface-alt); border: 1px solid var(--border); overflow-x: auto; font-size: 0.84rem; }
`;

const { basePath, publicPath, routerBasename, assetUrl, redirectUrl } =
  useRuntimeBasePath();

const route = useRoute();
const theme = ref<'dark' | 'light'>(
  typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'light'
    ? 'light'
    : 'dark',
);

const applyThemeAttr = (mode: 'dark' | 'light'): void => {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-theme', mode);
  document.documentElement.style.colorScheme = mode;
};

const toggleTheme = (): void => {
  theme.value = theme.value === 'dark' ? 'light' : 'dark';
};

onMounted(() => {
  if (typeof document !== 'undefined' && !document.getElementById('vue-demo-styles')) {
    const style = document.createElement('style');
    style.id = 'vue-demo-styles';
    style.textContent = VUE_DEMO_CSS;
    document.head.appendChild(style);
  }
  applyThemeAttr(theme.value);
});

watch(theme, (next) => applyThemeAttr(next));
</script>

<template>
  <div class="demo-shell">
    <a class="skip-link" href="#main">Skip to main content</a>
    <header class="demo-header">
      <RouterLink class="demo-brand" to="/">
        <img :src="assetUrl('/images/brand-mark.svg')" alt="Build-Once brand mark" width="28" />
        <span>Build-Once Vue 3 + Webpack 5</span>
      </RouterLink>
      <nav class="demo-nav" aria-label="Primary Navigation">
        <RouterLink to="/" :aria-current="route.path === '/' ? 'page' : undefined">Home</RouterLink>
        <RouterLink to="/items/99" :aria-current="route.path.startsWith('/items/') ? 'page' : undefined">Deep Link (Lazy Chunk)</RouterLink>
        <a :href="redirectUrl('/session-expired?reason=demo')">Session Recovery</a>
        <button
          type="button"
          class="demo-btn"
          aria-label="Toggle dark and light theme"
          :aria-pressed="theme === 'light'"
          @click="toggleTheme"
        >
          {{ theme === 'light' ? 'Dark Mode' : 'Light Mode' }}
        </button>
      </nav>
    </header>

    <main id="main" tabindex="-1" class="demo-card">
      <h1>Build-Once Vue 3 + Webpack 5 SPA</h1>
      <p>
        This exact compiled bundle runs unchanged at root (<code>/</code>) or any
        preview/release subpath (<code>/previews/pr-142</code>).
      </p>

      <pre class="demo-pre">{{ JSON.stringify({ basePath, publicPath, routerBasename }, null, 2) }}</pre>

      <RouterView />
    </main>
  </div>
</template>
