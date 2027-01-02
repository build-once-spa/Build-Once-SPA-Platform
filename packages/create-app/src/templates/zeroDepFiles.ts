import { SCAFFOLD_FILE_PATHS, SPA_BUNDLER } from '#create-app/config';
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

/** Generates zero-dependency strict-TS Web Components / native ESM SPA source files. */
export const buildZeroDepFiles = (config: ResolvedScaffoldConfig): PlannedFile[] => {
  const entrySrc = config.bundler === SPA_BUNDLER.TSC_ESM ? './main.js' : '/src/main.ts';
  const indexHtml = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${config.appName}</title>
    <link rel="stylesheet" href="./styles.css" />
  </head>
  <body>
    <app-shell></app-shell>
    <script type="module" src="${entrySrc}"></script>
  </body>
</html>
`;

  const appShellTs = `import { createClientRouter } from '@build-once-spa/client-router';
import { resolveBasePath } from '@build-once-spa/runtime-base-path';

const router = createClientRouter({
  routes: [
    { path: '/', title: 'Home' },
    { path: '/about', title: 'About' },
  ],
});

/** Zero-dependency Web Component shell with runtime base-path routing. */
export const defineAppShell = (): void => {
  if (typeof HTMLElement === 'undefined' || customElements.get('app-shell')) {
    return;
  }

  class AppShellElement extends HTMLElement {
    private unsubscribe: (() => void) | undefined;

    connectedCallback(): void {
      this.render();
      this.unsubscribe = router.subscribe(() => this.render());
    }

    disconnectedCallback(): void {
      this.unsubscribe?.();
    }

    private render(): void {
      const basePath = resolveBasePath();
      const currentPath = router.getLocation().appPath;
      this.innerHTML = [
        '<main class="spa-shell">',
        '  <h1>${config.appName}</h1>',
        '  <p>Runtime base path: <code>' + (basePath || '/') + '</code></p>',
        '  <nav class="spa-nav">',
        '    <a data-nav="/" href="' + router.href('/') + '">Home</a>',
        '    <a data-nav="/about" href="' + router.href('/about') + '">About</a>',
        '  </nav>',
        '  <section><h2>Route: ' + currentPath + '</h2></section>',
        '</main>',
      ].join('\\n');

      for (const link of this.querySelectorAll('a[data-nav]')) {
        link.addEventListener('click', (event) => {
          event.preventDefault();
          const target = link.getAttribute('data-nav');
          if (target) router.navigate(target);
        });
      }
    }
  }

  customElements.define('app-shell', AppShellElement);
};
`;

  const mainTs = `import { defineAppShell } from './appShell.js';

defineAppShell();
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
    { path: 'src/appShell.ts', content: appShellTs },
    { path: SCAFFOLD_FILE_PATHS.APP_TEST, content: unitTest },
    { path: 'src/main.ts', content: mainTs },
    { path: SCAFFOLD_FILE_PATHS.STYLES_CSS, content: SHARED_CSS },
  ];
};
