import {
  SbcGlossaryTerm,
  bindGlossaryTooltips,
  type GlossaryDictionary,
} from '@openwebclient/ui-chrome/glossary';
import { escapeHtml } from '@openwebclient/ui-kit/dom-utils';

export {
  BIO_GLOSSARY,
  CLINICAL_GLOSSARY,
  FINANCE_GLOSSARY,
  buildGlossaryDictionary,
  type DemoGlossaryInput,
} from './glossaryDictionaries.ts';

/** Registers the `<sbc-glossary-term>` custom element once in browser environments. */
export const ensureGlossaryElementsRegistered = (): void => {
  if (typeof customElements === 'undefined') return;
  if (!customElements.get('sbc-glossary-term')) {
    customElements.define('sbc-glossary-term', SbcGlossaryTerm);
  }
};

/** Renders a collapsed-by-default bottom expandable glossary panel (`RFC-005 §4.2`). */
export const renderDemoGlossaryPanel = (
  dict: GlossaryDictionary,
  title: string,
  subtitle: string,
): string => {
  const entries = Object.values(dict);
  return `
    <details class="panel glossary-panel" id="demo-glossary" data-glossary-skip="true" aria-label="${escapeHtml(title)}">
      <summary class="glossary-summary">
        <span class="glossary-summary-copy">
          <strong>${escapeHtml(title)}</strong> — ${escapeHtml(subtitle)} (${entries.length} terms)
        </span>
        <span class="http-pill glossary-toggle-pill">
          <span class="disclosure-expand-label">Click to Expand</span>
          <span class="disclosure-collapse-label">Click to Collapse</span>
        </span>
      </summary>
      <div class="glossary-grid">
        ${entries
      .map(
        (entry) => `
          <div class="glossary-card">
            <div class="glossary-term">
              <strong>${escapeHtml(entry.term)}</strong>${entry.formalExpansion
            ? ` <span class="glossary-formal">— ${escapeHtml(entry.formalExpansion)}</span>`
            : ''
          }
            </div>
            <div class="glossary-plain">${escapeHtml(entry.definition)}</div>
          </div>`,
      )
      .join('')}
      </div>
    </details>`;
};

/** Auto-annotates prose with anti-jitter `<sbc-glossary-term>` tooltips after every render (`RFC-005 §4.2`). */
export const attachDemoGlossary = (rootEl: HTMLElement, dict: GlossaryDictionary): number => {
  ensureGlossaryElementsRegistered();
  const mainEl = rootEl.querySelector<HTMLElement>('main') ?? rootEl;
  return bindGlossaryTooltips(mainEl, dict, {
    autoAnnotate: true,
    hoverOpenDelayMs: 220,
    hoverCloseDelayMs: 140,
    excludeSelector: '.diff-code, .kv-val, code, pre, [role="status"], [aria-live]',
  });
};
