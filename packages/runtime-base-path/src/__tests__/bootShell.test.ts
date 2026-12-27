import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_BOOT_SHELL_DELAY_MS,
  buildBootShellStyleCss,
  renderZeroFlashBootShell,
} from '../index.ts';

describe('runtime-base-path bootShell', () => {
  it('defaults delay to 180ms and emits keyframes, reduced-motion, and :not(:defined) containment', () => {
    assert.equal(DEFAULT_BOOT_SHELL_DELAY_MS, 180);

    const css = buildBootShellStyleCss();
    assert.ok(css.includes(':not(:defined) { visibility: hidden; }'));
    assert.ok(css.includes('@keyframes buildOnceBootReveal'));
    assert.ok(css.includes('[data-boot-shell] { opacity: 0;'));
    assert.ok(css.includes('animation-delay: 180ms;'));
    assert.ok(css.includes('animation-fill-mode: forwards;'));
    assert.ok(css.includes('@media (prefers-reduced-motion: reduce)'));
    assert.ok(css.includes('animation-duration: 0.01ms;'));
  });

  it('clamps custom delays to [0, 10000] and falls back to 180ms for non-finite inputs', () => {
    assert.ok(buildBootShellStyleCss(-50).includes('animation-delay: 0ms;'));
    assert.ok(buildBootShellStyleCss(0).includes('animation-delay: 0ms;'));
    assert.ok(buildBootShellStyleCss(249.6).includes('animation-delay: 250ms;'));
    assert.ok(buildBootShellStyleCss(99_999).includes('animation-delay: 10000ms;'));
    assert.ok(buildBootShellStyleCss(Number.NaN).includes('animation-delay: 180ms;'));
    assert.ok(buildBootShellStyleCss(Number.POSITIVE_INFINITY).includes('animation-delay: 180ms;'));
  });

  it('renders XSS-escaped boot shell markup with sanitized accent colors', () => {
    const html = renderZeroFlashBootShell({
      label: '  <script>alert("xss")</script> & \'App\'  ',
      delayMs: 220,
      accentColor: '#10b981',
    });

    assert.ok(html.startsWith('<div class="build-once-boot-shell" data-boot-shell role="status" aria-live="polite"'));
    assert.ok(html.includes('style="animation-delay:220ms;--boot-shell-accent:#10b981;"'));
    assert.ok(html.includes('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; &#39;App&#39;'));
    assert.equal(html.includes('<script>'), false);

    const injectedAccent = renderZeroFlashBootShell({
      label: 'Portal',
      accentColor: 'red; } <script>alert(1)</script>',
    });
    assert.ok(injectedAccent.includes('--boot-shell-accent:#38bdf8;'));
    assert.equal(injectedAccent.includes('<script>'), false);

    const tokenAccent = renderZeroFlashBootShell({
      label: 'Portal',
      accentColor: 'var(--brand-accent)',
    });
    assert.ok(tokenAccent.includes('--boot-shell-accent:var(--brand-accent);'));
  });
});
