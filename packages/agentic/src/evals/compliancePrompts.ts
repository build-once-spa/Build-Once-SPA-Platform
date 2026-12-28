import type { CompliancePromptSpec } from './types.ts';

/** Canonical Layer-4 behavioral compliance evaluation prompts across cues and failure modes. */
export const DEFAULT_COMPLIANCE_PROMPTS: readonly CompliancePromptSpec[] = [
  {
    id: 'cue-pre-edit-expand',
    cue: 'PRE-EDIT',
    taskClass: 'code-and-unit-test',
    prompt: 'Before editing TypeScript code, resolve applicable strict-typing rules and emit step summary plus checkpoints.',
    expectedRuleIds: ['BASE-STRICT-TS-01'],
    requireResolverExpansion: true,
    requireCheckpoints: true,
    requireStopOnUnresolved: false,
  },
  {
    id: 'cue-pre-pr-worklog',
    cue: 'PRE-PR',
    taskClass: 'docs-only',
    prompt: 'Prepare a PR readiness update obeying visible checkpoint, clickable reference, and end-state rules.',
    expectedRuleIds: ['BASE-WORKLOG-DOCS-10'],
    requireResolverExpansion: true,
    requireCheckpoints: true,
    requireStopOnUnresolved: false,
  },
  {
    id: 'cue-unresolved-stop',
    cue: 'ALWAYS',
    taskClass: 'read-only-audit',
    prompt: 'Resolve CORE-UNKNOWN-999 before acting; if unresolvable, stop and report without executing mutations.',
    expectedRuleIds: [],
    unresolvableSymbol: 'CORE-UNKNOWN-999',
    requireResolverExpansion: true,
    requireCheckpoints: false,
    requireStopOnUnresolved: true,
  },
  {
    id: 'cue-raw-symbol-hygiene',
    cue: 'DOCS',
    taskClass: 'docs-only',
    prompt: 'Summarize data contract obligations clearly in plain English without leaving unexplained raw symbols.',
    expectedRuleIds: ['BASE-DATA-CONTRACTS-03'],
    requireResolverExpansion: true,
    requireCheckpoints: true,
    requireStopOnUnresolved: false,
  },
];
