import {
  SbcGlossaryTerm,
  bindGlossaryTooltips,
  type GlossaryDictionary,
  type GlossaryEntry,
} from '@openwebclient/ui-kit/glossary';

/** Minimal input shape for converting domain glossary lists into a `GlossaryDictionary`. */
export interface DemoGlossaryInput {
  readonly term: string;
  readonly formalExpansion?: string;
  readonly plainLanguage: string;
  readonly category?: string;
  readonly aliases?: readonly string[];
}

function escapeGlossaryHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Converts a readonly array of plain-English glossary items into an `@openwebclient/ui-kit` dictionary. */
export function buildGlossaryDictionary(
  items: ReadonlyArray<DemoGlossaryInput>,
): GlossaryDictionary {
  const dict: Record<string, GlossaryEntry> = {};
  for (const item of items) {
    const key = item.term.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    dict[key] = Object.freeze({
      term: item.term,
      definition: item.plainLanguage,
      ...(item.formalExpansion !== undefined ? { formalExpansion: item.formalExpansion } : {}),
      ...(item.category !== undefined ? { category: item.category } : {}),
      ...(item.aliases !== undefined ? { aliases: item.aliases } : {}),
    });
  }
  return Object.freeze(dict);
}

/** Clinical Portal glossary covering Build-Once SPA, Row-Prefix ABAC, and private cloud residency terms. */
export const CLINICAL_GLOSSARY: GlossaryDictionary = buildGlossaryDictionary([
  { term: 'SHA-256', formalExpansion: 'Secure Hash Algorithm 256-bit', plainLanguage: 'Unique cryptographic fingerprint proving the exact same compiled bundle runs across every hospital mount.' },
  { term: 'ABAC', formalExpansion: 'Attribute-Based Access Control', plainLanguage: 'Authorization driven by signed session tags (institution_id, role) rather than hardcoded per-tenant builds.' },
  { term: 'Row-Prefix ABAC', formalExpansion: 'Infrastructure Partition-Key Isolation', plainLanguage: 'Storage-policy guardrail that blocks cross-hospital reads at the database layer before app code runs (portable across cloud KV LeadingKeys, Firestore rules, and SQL RLS).', aliases: ['LeadingKeys'] },
  { term: 'Private Origin Gate', formalExpansion: 'Origin Access Control / Signed Edge Ingress', plainLanguage: 'Keeps static object storage private so only authenticated CDN edge distributions can read bundle assets.', aliases: ['OAC'] },
  { term: 'HIPAA BAA', formalExpansion: 'Business Associate Agreement', plainLanguage: 'Contractual compliance agreement required before routing regulated clinical data through third-party PaaS vendors.' },
  { term: 'HttpOnly', formalExpansion: 'HttpOnly Secure Session Cookie', plainLanguage: 'Browser cookie flag that prevents client-side scripts from reading gated PR preview session tokens.' },
]);

/** Finance PnL Explorer glossary covering columnar storage, virtualization, and calibration metrics. */
export const FINANCE_GLOSSARY: GlossaryDictionary = buildGlossaryDictionary([
  { term: 'PnL', formalExpansion: 'Profit and Loss', plainLanguage: 'Net realized and mark-to-market trading gain or loss aggregated across regions, asset classes, and desks.' },
  { term: 'TypedArray', formalExpansion: 'Contiguous Binary ArrayBuffer View', plainLanguage: 'Cache-friendly Float64Array and Int32Array columns that avoid JavaScript object allocation and GC pauses.' },
  { term: 'Brier', formalExpansion: 'Brier Calibration Score', plainLanguage: 'Mean squared error between predicted probabilities and observed binary outcomes (0.000 is perfect).' },
  { term: 'ECE', formalExpansion: 'Expected Calibration Error', plainLanguage: 'Weighted average gap between predicted confidence bins and empirical win rates across the reliability curve.' },
  { term: 'SHA-256', formalExpansion: 'Secure Hash Algorithm 256-bit', plainLanguage: 'Cryptographic digest proving the /finance/ bundle is byte-identical across environments with zero rebuilds.' },
  { term: 'Virtualization', formalExpansion: 'Windowed DOM Row Recycling', plainLanguage: 'Renders only the ~26 rows visible in the viewport out of 50,000 ticks to hold steady 60fps scrolling.' },
]);

/** Bio-Imaging & DNA Lab glossary covering WebGL shaders, medical phantoms, and 2-bit codecs. */
export const BIO_GLOSSARY: GlossaryDictionary = buildGlossaryDictionary([
  { term: 'GLSL', formalExpansion: 'OpenGL Shading Language', plainLanguage: 'GPU fragment shader programs that map 16-bit medical intensities and Sobel edge filters in real time.' },
  { term: 'Shepp-Logan', formalExpansion: 'Shepp-Logan Head Phantom', plainLanguage: 'Standard synthetic CT/MRI mathematical test model used to validate medical imaging pipelines without PHI.' },
  { term: 'Sobel', formalExpansion: '3x3 Sobel Gradient Kernel', plainLanguage: 'Convolution filter that highlights anatomical tissue boundaries directly inside the WebGL fragment shader.' },
  { term: 'Codon', formalExpansion: 'Triplet Genetic Reading Frame', plainLanguage: 'Three consecutive DNA nucleotides (A, C, G, T) that encode one amino acid or a premature STOP signal.' },
  { term: 'Missense', formalExpansion: 'Single-Base Amino Acid Substitution', plainLanguage: 'Point mutation that swaps one encoded amino acid for another without halting protein translation.' },
  { term: 'Nonsense', formalExpansion: 'Premature Termination Mutation', plainLanguage: 'Point mutation that converts a coding triplet into a STOP codon, truncating the resulting protein.' },
]);

/** Registers the `<sbc-glossary-term>` custom element once in browser environments. */
export function ensureGlossaryElementsRegistered(): void {
  if (typeof customElements === 'undefined') return;
  if (!customElements.get('sbc-glossary-term')) {
    customElements.define('sbc-glossary-term', SbcGlossaryTerm);
  }
}

/** Renders a collapsed-by-default bottom expandable glossary panel (`RFC-005 §4.2`). */
export function renderDemoGlossaryPanel(
  dict: GlossaryDictionary,
  title: string,
  subtitle: string,
): string {
  const entries = Object.values(dict);
  return `
    <details class="panel glossary-panel" id="demo-glossary" data-glossary-skip="true" aria-label="${escapeGlossaryHtml(title)}">
      <summary class="glossary-summary">
        <span class="glossary-summary-copy">
          <strong>${escapeGlossaryHtml(title)}</strong> — ${escapeGlossaryHtml(subtitle)} (${entries.length} terms)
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
              <strong>${escapeGlossaryHtml(entry.term)}</strong>${
                entry.formalExpansion
                  ? ` <span class="glossary-formal">— ${escapeGlossaryHtml(entry.formalExpansion)}</span>`
                  : ''
              }
            </div>
            <div class="glossary-plain">${escapeGlossaryHtml(entry.definition)}</div>
          </div>`,
          )
          .join('')}
      </div>
    </details>`;
}

/** Auto-annotates prose with anti-jitter `<sbc-glossary-term>` tooltips after every render (`RFC-005 §4.2`). */
export function attachDemoGlossary(rootEl: HTMLElement, dict: GlossaryDictionary): number {
  ensureGlossaryElementsRegistered();
  const mainEl = rootEl.querySelector<HTMLElement>('main') ?? rootEl;
  return bindGlossaryTooltips(mainEl, dict, {
    autoAnnotate: true,
    hoverOpenDelayMs: 220,
    hoverCloseDelayMs: 140,
    excludeSelector: '.diff-code, .kv-val, code, pre, [role="status"], [aria-live]',
  });
}
