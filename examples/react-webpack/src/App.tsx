import React, { Suspense, useEffect, useState } from 'react';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
import { StaticImg, useRuntimeBasePath } from '@build-once-spa/react';

const LazyDetailsPage = React.lazy(() => import('./DetailsPage'));

const REACT_DEMO_CSS = `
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

export function App(): React.ReactElement {
  const { basePath, publicPath, routerBasename, redirectUrl } = useRuntimeBasePath();
  const location = useLocation();
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    if (typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'light') return 'light';
    return 'dark';
  });

  useEffect(() => {
    if (!document.getElementById('react-demo-styles')) {
      const style = document.createElement('style');
      style.id = 'react-demo-styles';
      style.textContent = REACT_DEMO_CSS;
      document.head.appendChild(style);
    }
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.style.colorScheme = theme;
  }, [theme]);

  return (
    <div className="demo-shell">
      <a className="skip-link" href="#main">Skip to main content</a>
      <header className="demo-header">
        <Link className="demo-brand" to="/">
          <StaticImg src="/images/brand-mark.svg" alt="Build-Once brand mark" width={28} />
          <span>Build-Once React + Webpack 5</span>
        </Link>
        <nav className="demo-nav" aria-label="Primary Navigation">
          <Link to="/" aria-current={location.pathname === '/' ? 'page' : undefined}>Home</Link>
          <Link to="/items/99" aria-current={location.pathname.startsWith('/items/') ? 'page' : undefined}>Deep Link (Lazy Chunk)</Link>
          <a href={redirectUrl('/session-expired?reason=demo')}>Session Recovery</a>
          <button
            type="button"
            className="demo-btn"
            aria-label="Toggle dark and light theme"
            aria-pressed={theme === 'light'}
            onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
          >
            {theme === 'light' ? 'Dark Mode' : 'Light Mode'}
          </button>
        </nav>
      </header>

      <main id="main" tabIndex={-1} className="demo-card">
        <h1>Build-Once React + Webpack 5 SPA</h1>
        <p>
          This exact compiled bundle runs unchanged at root (<code>/</code>) or
          any preview/release subpath (<code>/previews/pr-142</code>).
        </p>

        <pre className="demo-pre">{JSON.stringify({ basePath, publicPath, routerBasename }, null, 2)}</pre>

        <Suspense fallback={<p>Loading async chunk...</p>}>
          <Routes>
            <Route path="/" element={<p>Home route mounted cleanly.</p>} />
            <Route path="/items/:id" element={<LazyDetailsPage />} />
            <Route
              path="/session-expired"
              element={(
                <section aria-label="Session Recovery">
                  <p>Session expired demo state resolved cleanly in-app with zero dead-end 404s.</p>
                  <Link className="demo-btn" to="/">Return to Home</Link>
                </section>
              )}
            />
          </Routes>
        </Suspense>
      </main>
    </div>
  );
}
