import { createApp } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';
import {
  createRuntimeBasePathPlugin,
  getVueRouterBase,
} from '@build-once-spa/vue';
import App from './App.vue';

const router = createRouter({
  history: createWebHistory(getVueRouterBase()),
  routes: [
    {
      path: '/',
      name: 'home',
      component: { template: '<p>Home route mounted cleanly.</p>' },
    },
    {
      path: '/items/:id',
      name: 'item-details',
      component: () => import('./DetailsView.vue'),
    },
    {
      path: '/session-expired',
      name: 'session-expired',
      component: { template: '<section aria-label="Session Recovery"><p>Session expired demo state resolved cleanly in-app with zero dead-end 404s.</p><RouterLink class="demo-btn" to="/">Return to Home</RouterLink></section>' },
    },
  ],
});

createApp(App)
  .use(createRuntimeBasePathPlugin())
  .use(router)
  .mount('#app');
