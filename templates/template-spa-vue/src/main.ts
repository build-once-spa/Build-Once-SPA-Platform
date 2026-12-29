import { createApp } from 'vue';
import { setWebpackPublicPath } from '@build-once-spa/runtime-base-path';
import { createRuntimeBasePathPlugin } from '@build-once-spa/vue';
import App from './App.vue';
import './styles.css';

setWebpackPublicPath();

const app = createApp(App);
app.use(createRuntimeBasePathPlugin());
app.mount('#app');
