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

/** Generates thin React 19 SPA source files wired to `@build-once-spa/react` and `@build-once-spa/client-router`. */
export const buildReactFiles = (config: ResolvedScaffoldConfig): PlannedFile[] => {
  const indexHtml = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${config.appName}</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
`;

  const mainTsx = `import { StrictMode } from 'react';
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
`;

  const appTsx = `import { useEffect, useState } from 'react';
import { createClientRouter } from '@build-once-spa/client-router';
import { useRuntimeBasePath } from '@build-once-spa/react';

const router = createClientRouter({
  routes: [
    { path: '/', title: 'Home' },
    { path: '/about', title: 'About' },
  ],
});

/** Minimal thin React SPA shell with runtime base-path resolution. */
export const App = () => {
  const { basePath } = useRuntimeBasePath();
  const [routePath, setRoutePath] = useState(() => router.getLocation().appPath);

  useEffect(() => {
    return router.subscribe((loc) => setRoutePath(loc.appPath));
  }, []);

  return (
    <main className="spa-shell">
      <h1>${config.appName}</h1>
      <p>Runtime base path: <code>{basePath || '/'}</code></p>
      <nav className="spa-nav">
        <a href={router.href('/')} onClick={(e) => { e.preventDefault(); router.navigate('/'); }}>Home</a>
        <a href={router.href('/about')} onClick={(e) => { e.preventDefault(); router.navigate('/about'); }}>About</a>
      </nav>
      <section>
        <h2>Route: {routePath}</h2>
      </section>
    </main>
  );
};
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
    { path: 'src/App.tsx', content: appTsx },
    { path: SCAFFOLD_FILE_PATHS.APP_TEST, content: unitTest },
    { path: 'src/main.tsx', content: mainTsx },
    { path: SCAFFOLD_FILE_PATHS.STYLES_CSS, content: SHARED_CSS },
  ];
};
