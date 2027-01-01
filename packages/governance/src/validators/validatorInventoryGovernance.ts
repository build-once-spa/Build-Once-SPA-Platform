import { CI_COMPLETENESS_CLI_COMMAND, CI_COMPLETENESS_VALIDATOR_ID } from '#config/defaults/ciCompletenessCliDefaults.ts';
import type { DeterministicValidatorEntry } from './types.ts';

/** Additional governance lint and RFC validators registered in `DETERMINISTIC_VALIDATORS_INVENTORY`. */
export const GOVERNANCE_GUARD_VALIDATORS: readonly DeterministicValidatorEntry[] = [
  {
    id: CI_COMPLETENESS_VALIDATOR_ID,
    package: '@build-once-spa/governance',
    command: `build-once-gov ${CI_COMPLETENESS_CLI_COMMAND}`,
    exportName: 'evaluateCiCompleteness',
    category: 'changeset',
    deterministic: true,
    description: 'Verifies SHA-bound remote CI check-run completeness against expected checks before merge.',
  },
  {
    id: 'mermaid-mobile-safe',
    package: '@build-once-spa/governance',
    exportName: 'checkMermaidMobileSafe',
    category: 'lint',
    deterministic: true,
    description: 'Scans Markdown Mermaid blocks for HTML tags, raw \\n escapes, unquoted edge punctuation, inner subgraph directions, and non-ASCII operators.',
  },
  {
    id: 'require-ui-version-surface',
    package: '@build-once-spa/governance',
    exportName: 'checkUiVersionSurface',
    category: 'lint',
    deterministic: true,
    description: 'Verifies web UI repos emitting or referencing version.json mount a user-visible version surface in src/ or apps/.',
  },
  {
    id: 'rfc-inline-code-and-example-links',
    package: '@build-once-spa/governance',
    exportName: 'checkRfcInlineLinks',
    category: 'rfc',
    deterministic: true,
    description: 'Validates RFC rule declaration headings and inline examples/ links within 8 lines while rejecting bundled top-of-file dumps.',
  },
  {
    id: 'anti-metrics-guardrails',
    package: '@build-once-spa/governance',
    command: 'build-once-gov anti-metrics-guardrails',
    exportName: 'evaluateAntiMetricsGuardrails',
    category: 'changeset',
    deterministic: true,
    description: 'Enforces anti-metrics and fairness guardrails: no whole-file legacy penalties, no commit-count-only ranking, no punitive collaboration scoring, 2-period level decisions, and coaching/calibrated isolation.',
  },
];
