import type { DeliveryEvent, DeliveryState, DeliveryTransitionPlan } from './delivery.ts';
import type {
  DeliveryMode,
  VerificationFloor,
  VerificationFloorEvaluation,
  VerificationStage,
  VerificationTier,
} from './verification.ts';

/** Supported provider identifiers for the canonical `TaskTrackerAdapter` port. */
export type TaskTrackerProvider = 'github' | 'jira';

/** Repository-scoped integer work item reference (e.g., GitHub Issue `owner/repo#42`). */
export interface RepoScopedWorkItemRef {
  readonly provider: 'github';
  readonly owner: string;
  readonly repo: string;
  readonly number: number;
}

/** Cross-repository string-key work item reference (e.g., Jira `PROJ-123`). */
export interface KeyedWorkItemRef {
  readonly provider: 'jira';
  readonly key: string;
  readonly projectKey: string;
}

/** Canonical provider-agnostic work item identifier supporting repo integers and cross-repo string keys. */
export type WorkItemRef = RepoScopedWorkItemRef | KeyedWorkItemRef;

/** Feature capability flags advertised by a `TaskTrackerAdapter` implementation. */
export interface TaskTrackerCapabilities {
  readonly hierarchy: boolean;
  readonly boardSync: boolean;
  readonly idempotentComments: boolean;
}

/** Normalized work item node returned by hierarchy and transition operations. */
export interface WorkItemNode {
  readonly ref: WorkItemRef;
  readonly title: string;
  readonly state: 'OPEN' | 'CLOSED';
  readonly labels: readonly string[];
  readonly deliveryState?: DeliveryState;
  readonly url: string;
}

/** Normalized parent Epic and sibling child work items for provider-agnostic parent rollup. */
export interface WorkItemHierarchy {
  readonly item: WorkItemNode;
  readonly parent: (WorkItemNode & { readonly children: readonly WorkItemNode[] }) | null;
}

/** Optional metadata passed to `transitionDeliveryState` and delivery batch helpers. */
export interface WorkItemTransitionContext {
  readonly commitSha?: string;
  readonly runUrl?: string;
  readonly liveUrl?: string;
  readonly packageSpec?: string;
  readonly failureReason?: string;
  readonly verificationTier?: VerificationTier;
  readonly verificationStage?: VerificationStage;
  readonly verifier?: string;
  readonly verificationFloor?: VerificationFloor;
  readonly ledgerCommentMarker?: string;
  readonly deliveryMode?: DeliveryMode;
  readonly autoVerifyOnMerge?: boolean;
  readonly dryRun?: boolean;
  readonly syncBoards?: boolean;
}

/** Outcome of transitioning one work item through the deterministic Delivery FSM. */
export interface WorkItemTransitionResult {
  readonly ref: WorkItemRef;
  readonly plan: DeliveryTransitionPlan;
  readonly mutated: boolean;
  readonly syncedBoards: number;
  readonly verification?: VerificationFloorEvaluation;
}

/** Open work item candidate inspected during cross-provider ticket drift audits. */
export interface DriftCandidateItem {
  readonly ref: WorkItemRef;
  readonly title: string;
  readonly url: string;
  readonly labels: readonly string[];
  readonly childCount: number;
  readonly closedChildCount: number;
  readonly mergedChangesetAt: string | null;
}

/** Scoped collection of open drift candidates returned by `listDriftCandidates`. */
export interface DriftCandidateSet {
  readonly scope: string;
  readonly sinceIso: string;
  readonly openItems: readonly DriftCandidateItem[];
}

/** Aggregated report returned by `applyWorkItemDeliveryTransitions`. */
export interface WorkItemDeliveryBatchReport {
  readonly ok: boolean;
  readonly provider: TaskTrackerProvider;
  readonly event: DeliveryEvent;
  readonly dryRun: boolean;
  readonly results: readonly WorkItemTransitionResult[];
}

/** Provider-agnostic 5-operation task tracker port (owner-signed-off scope cap). */
export interface TaskTrackerAdapter {
  readonly provider: TaskTrackerProvider;
  readonly capabilities: TaskTrackerCapabilities;
  getWorkItemHierarchy(ref: WorkItemRef): Promise<WorkItemHierarchy>;
  transitionDeliveryState(ref: WorkItemRef, event: DeliveryEvent, context?: WorkItemTransitionContext): Promise<WorkItemTransitionResult>;
  upsertIdempotentComment(ref: WorkItemRef, marker: string, body: string): Promise<void>;
  syncBoardFields(ref: WorkItemRef, state: DeliveryState): Promise<number>;
  listDriftCandidates(scope: string, sinceIso: string): Promise<DriftCandidateSet>;
}
