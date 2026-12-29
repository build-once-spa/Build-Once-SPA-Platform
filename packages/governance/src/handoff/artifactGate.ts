import { okFromFindings } from './artifactText.ts';
import type { HandoffGateFinding } from './artifactText.ts';
import { evaluateMergeQueue } from './mergeQueueRules.ts';
import { evaluateProvenance } from './provenanceRules.ts';
import { renderHandoffArtifactTemplate } from './workLogTemplate.ts';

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

/** Default canonical handoff/completion template accepted by the artifact gate. */
export const HANDOFF_ARTIFACT_TEMPLATE = renderHandoffArtifactTemplate();

/** Validates persisted merge-queue and/or method-provenance handoff artifacts deterministically. */
export const validateHandoffArtifacts = (
  markdown: string,
  options: HandoffArtifactGateOptions = {},
): HandoffArtifactGateResult => {
  const requirement = options.require ?? 'all';
  const findings: HandoffGateFinding[] = [];

  const skippedQueue: {
    readonly findings: readonly HandoffGateFinding[];
    readonly kind: 'skipped';
    readonly targets: readonly string[];
  } = { findings: [], kind: 'skipped', targets: [] };

  const queueResult = requirement === 'provenance' ? skippedQueue : evaluateMergeQueue(markdown);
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
};
