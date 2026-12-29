import { createClientRouter } from '@build-once-spa/client-router';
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
        '  <h1>template-spa-zero-dep</h1>',
        '  <p>Runtime base path: <code>' + (basePath || '/') + '</code></p>',
        '  <nav class="spa-nav">',
        '    <a data-nav="/" href="' + router.href('/') + '">Home</a>',
        '    <a data-nav="/about" href="' + router.href('/about') + '">About</a>',
        '  </nav>',
        '  <section><h2>Route: ' + currentPath + '</h2></section>',
        '</main>',
      ].join('\n');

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
