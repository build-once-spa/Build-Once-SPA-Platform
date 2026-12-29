import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RuntimeBasePathProvider } from '@build-once-spa/react';
import { setWebpackPublicPath } from '@build-once-spa/runtime-base-path';
import { App } from './App.tsx';
import './styles.css';

setWebpackPublicPath();

const rootElement = document.getElementById('root');
if (rootElement) {
  createRoot(rootElement).render(
    <StrictMode>
      <RuntimeBasePathProvider>
        <App />
      </RuntimeBasePathProvider>
    </StrictMode>,
  );
}
