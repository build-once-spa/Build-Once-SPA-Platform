import { useEffect, useState } from 'react';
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
      <h1>template-spa-react</h1>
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
