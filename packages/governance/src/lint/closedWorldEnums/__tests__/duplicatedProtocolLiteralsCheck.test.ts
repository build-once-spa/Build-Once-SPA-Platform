import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { checkDuplicatedProtocolLiterals } from '../duplicatedProtocolLiteralsCheck.ts';
import type { ParsedSourceFile } from '../types.ts';

const parseVirtual = (relPath: string, code: string): ParsedSourceFile => ({
  filePath: `/virtual/${relPath}`,
  relPath,
  packageRoot: '/virtual',
  sf: ts.createSourceFile(relPath, code, ts.ScriptTarget.Latest, true),
});

describe('checkDuplicatedProtocolLiterals', () => {
  it('flags raw observedAttributes literals duplicated in DOM attribute methods and attributeChangedCallback', () => {
    const files = [
      parseVirtual(
        'src/el.ts',
        `
          export class MyEl extends HTMLElement {
            static observedAttributes = ['mode', 'theme'];
            connectedCallback() {
              this.getAttribute('mode');
              this.setAttribute('theme', 'dark');
              this.hasAttribute('mode');
              this.removeAttribute('theme');
            }
            attributeChangedCallback(name: string) {
              if (name === 'mode') return;
              switch (name) {
                case 'theme': break;
              }
            }
          }
        `,
      ),
    ];

    const hits = checkDuplicatedProtocolLiterals(ts, files);
    assert.equal(hits.length, 6);
    for (const hit of hits) {
      assert.match(hit, /RFC-001-TOTAL-COUPLED-REGISTRIES/);
      assert.match(hit, /observedAttributes/);
    }
  });

  it('flags raw observedAttributes literals declared via static getter', () => {
    const files = [
      parseVirtual(
        'src/getterEl.ts',
        `
          export class GetterEl extends HTMLElement {
            static get observedAttributes() { return ['variant']; }
            attributeChangedCallback(name: string) {
              if ('variant' === name) return;
            }
          }
        `,
      ),
    ];

    const hits = checkDuplicatedProtocolLiterals(ts, files);
    assert.equal(hits.length, 1);
    assert.match(hits[0] ?? '', /'variant'/);
  });

  it('allows frozen attribute maps and Object.values(ATTR) in observedAttributes', () => {
    const files = [
      parseVirtual(
        'src/cleanEl.ts',
        `
          const ATTR = Object.freeze({ MODE: 'mode', THEME: 'theme' } as const);
          export class CleanEl extends HTMLElement {
            static observedAttributes = Object.values(ATTR);
            connectedCallback() {
              this.getAttribute(ATTR.MODE);
              this.setAttribute(ATTR.THEME, 'dark');
            }
            attributeChangedCallback(name: string) {
              if (name === ATTR.MODE) return;
              switch (name) {
                case ATTR.THEME: break;
              }
            }
          }
        `,
      ),
    ];

    const hits = checkDuplicatedProtocolLiterals(ts, files);
    assert.equal(hits.length, 0);
  });

  it('flags duplicated CustomEvent and namespaced addEventListener/removeEventListener literals across a package', () => {
    const files = [
      parseVirtual(
        'src/emitter.ts',
        `
          export const emitReady = (el: HTMLElement) => {
            el.dispatchEvent(new CustomEvent('oc:player-ready'));
            el.dispatchEvent(new CustomEvent('oc-seek'));
          };
        `,
      ),
      parseVirtual(
        'src/listener.ts',
        `
          export const bind = (el: HTMLElement, fn: EventListener) => {
            el.addEventListener('oc:player-ready', fn);
            el.removeEventListener('oc-seek', fn);
          };
        `,
      ),
    ];

    const hits = checkDuplicatedProtocolLiterals(ts, files);
    assert.equal(hits.length, 2);
    assert.match(hits[0] ?? '', /'oc:player-ready'/);
    assert.match(hits[1] ?? '', /'oc-seek'/);
  });

  it('ignores standard W3C DOM events without - or : and frozen event constant maps', () => {
    const files = [
      parseVirtual(
        'src/events.ts',
        `
          export const EVENTS = Object.freeze({ READY: 'oc:player-ready', SEEK: 'oc-seek' } as const);
          export const bindA = (el: HTMLElement, fn: EventListener) => {
            el.addEventListener('click', fn);
            el.addEventListener('keydown', fn);
            el.addEventListener(EVENTS.READY, fn);
            el.dispatchEvent(new CustomEvent(EVENTS.SEEK));
          };
        `,
      ),
      parseVirtual(
        'src/other.ts',
        `
          import { EVENTS } from './events.ts';
          export const bindB = (el: HTMLElement, fn: EventListener) => {
            el.addEventListener('click', fn);
            el.removeEventListener('keydown', fn);
            el.removeEventListener(EVENTS.READY, fn);
          };
        `,
      ),
    ];

    const hits = checkDuplicatedProtocolLiterals(ts, files);
    assert.equal(hits.length, 0);
  });
});
