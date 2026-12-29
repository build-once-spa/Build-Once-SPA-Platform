/** One ranked remediation option surfaced when a PR exceeds diff-size budgets (`#279`). */
export interface DiffRemediationOption {
  readonly rank: 1 | 2 | 3;
  readonly id: 'split-subtasks-stacked-prs' | 'lossless-module-decomposition' | 'human-only-exemption-label';
  readonly title: string;
  readonly description: string;
}

/** Structured split-plan checklist fields emitted alongside diff-ceiling warnings/errors. */
export interface DiffSplitPlanHint {
  readonly umbrellaTicket: string;
  readonly subtickets: string;
  readonly prOrder: string;
  readonly mergeQueue: string;
  readonly postStepVerification: string;
  readonly freshApprovalReminder: string;
}

/** Actionable remediation payload returned on `ChangesetReport.remediation` when diff thresholds trigger. */
export interface DiffSizeRemediation {
  readonly triggerCode: 'DIFF_SIZE_WARN' | 'DIFF_SIZE_MAX';
  readonly countedLines: number;
  readonly limitLines: number;
  readonly antiCompactionWarning: string;
  readonly options: readonly DiffRemediationOption[];
  readonly splitPlan: DiffSplitPlanHint;
}

const ANTI_COMPACTION_WARNING =
  'Do not merge unrelated test files, strip semantic blank lines, or collapse imports solely to fit the line cap.';

const ORDERED_OPTIONS: readonly DiffRemediationOption[] = Object.freeze([
  {
    rank: 1,
    id: 'split-subtasks-stacked-prs',
    title: 'Split into subtasks/subtickets and separate or stacked atomic PRs',
    description:
      'Create cohesive sub-issues (`1 PR ≈ 1 sub-issue` via `Closes #<sub>`), order PRs cleanly in a persisted merge queue, and keep each diff squash-friendly.',
  },
  {
    rank: 2,
    id: 'lossless-module-decomposition',
    title: 'Lossless file/module decomposition',
    description:
      'Split oversized modules or docs into linked cohesive files without truncating rules, tests, or readability.',
  },
  {
    rank: 3,
    id: 'human-only-exemption-label',
    title: 'Human-only exemption label (`chore:large-diff-approved`)',
    description:
      'Reserve for genuinely indivisible changesets with recorded rationale; agents must never self-apply this label.',
  },
]);

/** Builds structured split-PR remediation guidance for `DIFF_SIZE_WARN` and `DIFF_SIZE_MAX`. */
export const buildDiffSizeRemediation = (
  triggerCode: 'DIFF_SIZE_WARN' | 'DIFF_SIZE_MAX',
  countedLines: number,
  limitLines: number,
): DiffSizeRemediation => {
  return {
    triggerCode,
    countedLines,
    limitLines,
    antiCompactionWarning: ANTI_COMPACTION_WARNING,
    options: ORDERED_OPTIONS,
    splitPlan: {
      umbrellaTicket: 'Link parent Epic/umbrella issue (`Refs #<epic>`).',
      subtickets: 'Split remaining slices into atomic sub-issues (`<= 1d` each, `Closes #<sub>`).',
      prOrder: 'Declare PR stack/merge order (upstream contract -> tests/docs -> consumers).',
      mergeQueue: 'Persist numbered linked targets in `HANDOFF.md` (`context handoff --check --require merge-queue`).',
      postStepVerification: 'Run `typecheck`, `lint`, `quality:check`, and `test:coverage:gate` per slice.',
      freshApprovalReminder: 'Each PR merge requires fresh explicit per-action human approval.',
    },
  };
};

/** Formats concise ordered remediation guidance appended to diff-size finding messages. */
export const formatDiffSizeGuidance = (remediation: DiffSizeRemediation): string => {
  const steps = remediation.options.map((opt) => `${opt.rank}) ${opt.title}`).join('; ');
  return `Remediation order: ${steps}. ${remediation.antiCompactionWarning}`;
};
