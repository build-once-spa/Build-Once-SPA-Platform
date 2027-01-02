import type { LintRemediationHint } from './lintHintsCatalog.ts';

/** Additional RFC-005 and RFC-001 remediation hints keyed by AST violation key. */
export const EXTRA_HINTS_BY_KEY: Readonly<Record<string, LintRemediationHint>> = Object.freeze({
  'no-inline-styles': {
    ruleId: 'RFC-005-NO-INLINE-STYLES',
    examplesRef: 'examples/rfc-005.md#rfc-005-no-inline-styles',
    fixSuggestion: 'Move inline styles into constructable stylesheets or theme tokens.',
  },
  'theme-tokens': {
    ruleId: 'RFC-005-THEME-TOKENS',
    examplesRef: 'examples/rfc-005.md#rfc-005-theme-tokens',
    fixSuggestion: 'Use CSS custom property theme tokens instead of hardcoded literals.',
  },
  'no-inline-ui-copy': {
    ruleId: 'RFC-005-TYPED-UI-COPY-CATALOGS',
    examplesRef: 'examples/rfc-005.md#rfc-005-typed-ui-copy-catalogs',
    fixSuggestion: 'Move user-facing copy into typed copy/i18n catalogs.',
  },
  'no-repeated-config-defaults': {
    ruleId: 'RFC-001-CANONICAL-CONFIG-DEFAULTS',
    examplesRef: 'examples/rfc-001.md#rfc-001-canonical-config-defaults',
    fixSuggestion: 'Centralize repeated config defaults in canonical *Defaults.ts or *Constants.ts modules.',
  },
  'orphan-deferred-module': {
    ruleId: 'RFC-001-NO-ORPHAN-DEFERRED-MODULES',
    examplesRef: 'examples/rfc-001.md#rfc-001-no-orphan-deferred-modules',
    fixSuggestion: 'Wire deferred modules to their runtime entry or remove dead code.',
  },
});
