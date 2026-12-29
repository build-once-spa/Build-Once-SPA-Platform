<script setup lang="ts">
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
    <h1>template-spa-vue</h1>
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
