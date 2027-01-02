import type { EnforcementSeverity } from '@build-once-spa/contracts/governance';
import type { TICKET_CREATION_FLOOR } from './ticketCreationFloor.ts';

/** Enforcement floor for ticket-creation field and project-membership validation. */
export type TicketCreationFloor = (typeof TICKET_CREATION_FLOOR)[keyof typeof TICKET_CREATION_FLOOR];

/** Enforcement mode for configurable task-size soft-cap checks (`#435`). */
export type TaskSoftCapMode = EnforcementSeverity;

/** Configurable thresholds and mode for task-size soft-cap and calibration checks (`#435`). */
export interface TaskSoftCapPolicy {
  readonly mode?: TaskSoftCapMode;
  readonly storyThresholdPoints?: number;
  readonly storyThresholdRepos?: number;
  readonly storyThresholdCriteria?: number;
  readonly epicThresholdPoints?: number;
  readonly epicThresholdRepos?: number;
  readonly epicThresholdPhases?: number;
  readonly calibrationOversizedRateMax?: number;
}

/** Fully resolved task-size soft-cap policy with all numeric thresholds populated. */
export interface ResolvedTaskSoftCapPolicy {
  readonly mode: TaskSoftCapMode;
  readonly storyThresholdPoints: number;
  readonly storyThresholdRepos: number;
  readonly storyThresholdCriteria: number;
  readonly epicThresholdPoints: number;
  readonly epicThresholdRepos: number;
  readonly epicThresholdPhases: number;
  readonly calibrationOversizedRateMax: number;
}

/** Merged PR sample evaluated by the 30-day task-sizing calibration audit (`#435`). */
export interface TaskSizingCalibrationSample {
  readonly prNumber?: number;
  readonly issueType?: string;
  readonly labels?: readonly string[];
  readonly diffLines: number;
  readonly mergedAt?: string;
  readonly largeDiffApproved?: boolean;
}

/** Structured calibration audit report returned by `evaluateTaskSizingCalibration`. */
export interface TaskSizingCalibrationReport {
  readonly ok: boolean;
  readonly oversizedCount: number;
  readonly totalCount: number;
  readonly rate: number;
  readonly maxRate: number;
  readonly findings: readonly TicketCreationFinding[];
}

/** Mapping rule associating a repository prefix (`owner/*`) with required ProjectV2 IDs. */
export interface RepoProjectRule {
  readonly prefix: string;
  readonly projectIds: readonly string[];
}

/** Board field values supplied or inspected during ticket-creation validation. */
export interface TicketBoardFieldsInput {
  readonly status?: string;
  readonly priority?: string;
  readonly roadmapTrack?: string;
  readonly effort?: string;
  readonly roi?: number;
  readonly effortPoints?: number;
  readonly priorityScore?: number;
}

/** Input describing a newly created or proposed ticket to validate against `#249` policy. */
export interface TicketCreationInput {
  readonly repo: string;
  readonly title: string;
  readonly body: string;
  readonly labels: readonly string[];
  readonly assignees?: readonly string[];
  readonly projectIds?: readonly string[];
  readonly touchedRepos?: readonly string[];
  readonly repoCount?: number;
  readonly acceptanceCriteriaCount?: number;
  readonly phaseCount?: number;
  readonly childIssueCount?: number;
  readonly boardFields?: TicketBoardFieldsInput;
  readonly projectMembershipOverride?: readonly string[];
}

/** Configurable policy controlling the ticket-creation validation floor and rules. */
export interface TicketCreationPolicy {
  readonly floor?: TicketCreationFloor;
  readonly requiredLabelPrefixes?: Readonly<Record<'type' | 'priority' | 'effort' | 'track', string>>;
  readonly requiredBodySections?: readonly string[];
  readonly expectedStatus?: string;
  readonly decimals?: number;
  readonly repoProjectRules?: readonly RepoProjectRule[];
  readonly allowUnmappedRepo?: boolean;
  readonly allowAssignees?: boolean;
  readonly softCap?: TaskSoftCapPolicy;
}

/** Individual validation finding emitted by `validateTicketCreation`. */
export interface TicketCreationFinding {
  readonly code: string;
  readonly severity: 'error' | 'warn' | 'warning';
  readonly message: string;
}

/** Structured project membership resolution output from `resolveRequiredProjectMemberships`. */
export interface ResolvedProjectMembership {
  readonly ok: boolean;
  readonly requiredProjectIds: readonly string[];
  readonly missingProjectIds: readonly string[];
  readonly unmappedRepos: readonly string[];
  readonly usedOverride: boolean;
}

/** Structured validation report returned by `validateTicketCreation`. */
export interface TicketCreationValidationReport {
  readonly ok: boolean;
  readonly floor: TicketCreationFloor;
  readonly repo: string;
  readonly requiredProjectIds: readonly string[];
  readonly missingProjectIds: readonly string[];
  readonly computedPriorityScore?: number;
  readonly findings: readonly TicketCreationFinding[];
}
