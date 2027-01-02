import { createEnumGuard } from '@build-once-spa/contracts/enums';
import { okFromFindings } from './artifactText.ts';
import type { HandoffGateFinding } from './artifactText.ts';
import { evaluateMergeQueue } from './mergeQueueRules.ts';
import { evaluateProvenance } from './provenanceRules.ts';
import { renderHandoffArtifactTemplate } from './workLogTemplate.ts';

/** Closed-world rule-pack selectors for handoff artifact validation. */
export const HANDOFF_ARTIFACT_REQUIREMENT = /*#__PURE__*/ Object.freeze({
  ALL: 'all',
  MERGE_QUEUE: 'merge-queue',
  PROVENANCE: 'provenance',
} as const);

/** Which handoff artifact rule pack(s) to evaluate (`all` runs both). */
export type HandoffArtifactRequirement =
  (typeof HANDOFF_ARTIFACT_REQUIREMENT)[keyof typeof HANDOFF_ARTIFACT_REQUIREMENT];

/** Runtime type guard for `HandoffArtifactRequirement`. */
export const isHandoffArtifactRequirement: (value: unknown) => value is HandoffArtifactRequirement =
  createEnumGuard(HANDOFF_ARTIFACT_REQUIREMENT);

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
  const requirement = options.require ?? HANDOFF_ARTIFACT_REQUIREMENT.ALL;
  const findings: HandoffGateFinding[] = [];

  const skippedQueue: {
    readonly findings: readonly HandoffGateFinding[];
    readonly kind: 'skipped';
    readonly targets: readonly string[];
  } = { findings: [], kind: 'skipped', targets: [] };

  const queueResult = requirement === HANDOFF_ARTIFACT_REQUIREMENT.PROVENANCE ? skippedQueue : evaluateMergeQueue(markdown);
  findings.push(...queueResult.findings);

  const provenanceFindings = requirement === HANDOFF_ARTIFACT_REQUIREMENT.MERGE_QUEUE ? [] : evaluateProvenance(markdown);
  findings.push(...provenanceFindings);

  return {
    ok: okFromFindings(findings),
    require: requirement,
    kind: queueResult.kind,
    findings,
    targets: queueResult.targets,
    checks: {
      mergeQueue: requirement === HANDOFF_ARTIFACT_REQUIREMENT.PROVENANCE ? 'skipped' : (queueResult.findings.length === 0 ? 'pass' : 'fail'),
      provenance: requirement === HANDOFF_ARTIFACT_REQUIREMENT.MERGE_QUEUE ? 'skipped' : (provenanceFindings.length === 0 ? 'pass' : 'fail'),
    },
  };
};
