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

**User-Visible Channel:** Present the plan, evidence, blockers, approval questions, and the visible work-log baseline in the user-visible response (not only in tool logs, files, or HANDOFF.md writes; see RFC-004 §4.11).

**Merge Queue:** No ordered merge queue required — <concrete rationale> (only for trivial single-target or genuinely order-insensitive work; technical independence alone does not exempt a multi-PR batch with overlapping files, shared cross-closing ticket, batched approvals, or post-merge tails—persist a \`### Merge Queue\` block with numbered linked targets, dependency rationale, prerequisites, stop conditions, post-step verification, and a plan-only fresh-approval reminder instead). Run \`npx build-once-agentic context handoff --check <path> --require merge-queue\` before reporting ready and include the queue/exemption plus gate result in the user-visible report.

**Commands/Method:** \`gh pr list --state open --json number,mergeable\` — source: open PRs in target repos; computed: dependency order by base branch. Surface this in the user-visible report.
**Progress/Checkpoints:**
- Checkpoint 1 - <title>:
  - **Running:** \`<command>\` — link to executed script ([script.py](file:///tmp/script.py)) + brief summary of its purpose
  - **Why:** <brief reason>
  - **Result/evidence:** <observed state>
  - **Next:** <next step/blocker/approval>
- Completion end-state: detailed report with candidate PR links, changes made (file/PR links), verification evidence (commands + outcomes/metrics), executed script files (links + summaries), merge queue/exemption + persisted artifact/gate result for multi-target work, remaining approval-gated steps + open tickets/PRs, unresolved gaps.
- Start each checkpoint with \`Checkpoint # - title\` and separate completed checkpoints with a clear \`---\` delimiter for parseability.
- Immediately publish clickable links to candidate PRs once created, before waiting on checks, and repeat the links in subsequent status updates while waiting, so the human can follow along.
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
