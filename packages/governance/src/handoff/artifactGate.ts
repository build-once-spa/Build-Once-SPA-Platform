import { okFromFindings } from './artifactText.ts';
import type { HandoffGateFinding } from './artifactText.ts';
import { evaluateMergeQueue } from './mergeQueueRules.ts';
import { evaluateProvenance } from './provenanceRules.ts';

/** Which handoff artifact rule pack(s) to evaluate (`all` runs both). */
export type HandoffArtifactRequirement = 'all' | 'merge-queue' | 'provenance';

/** Options for deterministic handoff artifact validation. */
export interface HandoffArtifactGateOptions {
  readonly require?: HandoffArtifactRequirement;
}

/** Per-rule-pack outcome summary returned by `validateHandoffArtifacts`. */
export interface HandoffArtifactCheckSummary {
  readonly mergeQueue: 'pass' | 'fail' | 'skipped';
  readonly provenance: 'pass' | 'fail' | 'skipped';
}

/** Result of validating persisted merge-queue and/or method-provenance handoff artifacts. */
export interface HandoffArtifactGateResult {
  readonly ok: boolean;
  readonly require: HandoffArtifactRequirement;
  readonly kind: 'merge-queue' | 'no-ordered-queue-required' | 'skipped';
  readonly findings: readonly HandoffGateFinding[];
  readonly targets: readonly string[];
  readonly checks: HandoffArtifactCheckSummary;
}

/** Canonical reusable handoff/completion template accepted by the artifact gate. */
export const HANDOFF_ARTIFACT_TEMPLATE = `## Handoff / completion report

**Merge Queue:** No ordered merge queue required — single-step or independent targets. For multi-target/dependency-ordered fan-outs, replace this line with a \`### Merge Queue\` block containing numbered linked targets, dependency rationale, prerequisites, stop conditions, post-step verification, and a plan-only fresh-approval reminder.

**Commands/Method:** \`gh pr list --state open --json number,mergeable\` — source: open PRs in target repos; computed: dependency order by base branch.
**Progress/Checkpoints:**
- start: read ticket scope and target repos.
- transition: ran governance tests and opened linked PR.
- done: all listed checks green with exact-SHA evidence.
`;

/** Validates persisted merge-queue and/or method-provenance handoff artifacts deterministically. */
export function validateHandoffArtifacts(
  markdown: string,
  options: HandoffArtifactGateOptions = {},
): HandoffArtifactGateResult {
  const requirement = options.require ?? 'all';
  const findings: HandoffGateFinding[] = [];

  const queueResult = requirement === 'provenance'
    ? { findings: [] as HandoffGateFinding[], kind: 'skipped' as const, targets: [] as string[] }
    : evaluateMergeQueue(markdown);
  findings.push(...queueResult.findings);

  const provenanceFindings = requirement === 'merge-queue' ? [] : evaluateProvenance(markdown);
  findings.push(...provenanceFindings);

  return {
    ok: okFromFindings(findings),
    require: requirement,
    kind: queueResult.kind,
    findings,
    targets: queueResult.targets,
    checks: {
      mergeQueue: requirement === 'provenance' ? 'skipped' : (queueResult.findings.length === 0 ? 'pass' : 'fail'),
      provenance: requirement === 'merge-queue' ? 'skipped' : (provenanceFindings.length === 0 ? 'pass' : 'fail'),
    },
  };
}
