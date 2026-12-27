<script setup lang="ts">
import { useRoute } from 'vue-router';

const route = useRoute();
</script>

<template>
  <section>
    <h2>Async Chunk Route</h2>
    <p>
      Loaded item <strong>{{ route.params['id'] }}</strong> from a dynamically
      fetched Webpack chunk using the runtime <code>__webpack_public_path__</code>.
    </p>
  </section>
</template>
