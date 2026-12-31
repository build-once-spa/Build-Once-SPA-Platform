import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { checkUnguardedOverlayHydration } from '../overlayHydrationCheck.ts';

describe('checkUnguardedOverlayHydration', () => {
  it('flags overlay classes writing Shadow DOM in render() from connectedCallback() without a guard', () => {
    const sf = ts.createSourceFile(
      'banner.ts',
      `class WelcomeBanner extends HTMLElement {
        connectedCallback() { this.render(); }
        render() { if (this.shadowRoot) this.shadowRoot.innerHTML = '<p>hi</p>'; }
      }`,
      ts.ScriptTarget.Latest,
      true,
    );
    const hits = checkUnguardedOverlayHydration(ts, sf, 'banner.ts');
    assert.equal(hits.length, 1);
    assert.match(hits[0] ?? '', /WelcomeBanner\.render\(\)/);
  });

  it('passes when render() guards on hidden or readiness', () => {
    const sf = ts.createSourceFile(
      'banner.ts',
      `class WelcomeBanner extends HTMLElement {
        connectedCallback() { this.render(); }
        render() {
          if (this.hidden || !this.shadowRoot) return;
          this.shadowRoot.innerHTML = '<p>hi</p>';
        }
      }`,
      ts.ScriptTarget.Latest,
      true,
    );
    assert.deepEqual(checkUnguardedOverlayHydration(ts, sf, 'banner.ts'), []);
  });
});
