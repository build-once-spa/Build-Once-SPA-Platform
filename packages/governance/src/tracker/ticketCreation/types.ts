/** Enforcement floor for ticket-creation field and project-membership validation. */
export type TicketCreationFloor = 'all' | 'standard' | 'minimal' | 'off';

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
}

/** Individual validation finding emitted by `validateTicketCreation`. */
export interface TicketCreationFinding {
  readonly code: string;
  readonly severity: 'error' | 'warning';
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
