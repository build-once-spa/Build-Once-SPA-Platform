import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import {
  DELIVERY_EVENTS,
  VERIFICATION_FLOORS,
  VERIFICATION_STAGES,
  VERIFICATION_TIERS,
  applyWorkItemDeliveryTransitions,
  extractDeliveryWorkItemRefs,
  isVerificationFloor,
  isVerificationStage,
  isVerificationTier,
  parseWorkItemRef,
} from '#tracker/index.ts';
import type {
  DeliveryEvent,
  DeliveryMode,
  TaskTrackerProvider,
  VerificationFloor,
  VerificationStage,
  VerificationTier,
  WorkItemRef,
} from '#tracker/index.ts';
import { getCsvFlag, getOptionalFlag, parseRepoSlug } from '../core/flagUtils.ts';
import { createGovFailure, createGovSuccess } from '../core/responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from '../core/types.ts';
import { createTaskTrackerFromCli } from './taskTrackerFactory.ts';

/** Validated common CLI flags shared by issue-based and work-item-based delivery commands. */
export interface ParsedDeliveryFlags {
  readonly eventFlag: DeliveryEvent;
  readonly parsedRepo: { readonly owner: string; readonly repo: string } | null;
  readonly verificationTier?: VerificationTier;
  readonly verificationStage?: VerificationStage;
  readonly floorFlag?: VerificationFloor;
  readonly verifierFlag?: string;
  readonly sourceText?: string;
  readonly deliveryModeFlag?: DeliveryMode;
  readonly autoVerifyOnMerge?: boolean;
}

/** Validates `--event`, `--repo`, `--tier`, `--stage`, and `--floor` CLI flags for `ticket-delivery`. */
export const validateDeliveryFlags = (
  event: GovernanceCliEvent,
): { readonly ok: true; readonly value: ParsedDeliveryFlags } | { readonly ok: false; readonly error: GovernanceCliResponse } => {
  const rawEvent = getOptionalFlag(event.flags, 'event');
  const eventFlag = DELIVERY_EVENTS.find((candidate) => candidate === rawEvent);
  if (!eventFlag) {
    return {
      ok: false,
      error: createGovFailure('Invalid Delivery Event', `ticket-delivery requires --event <${DELIVERY_EVENTS.join('|')}>.`, HTTP_STATUS.BAD_REQUEST),
    };
  }

  const repoSlug = getOptionalFlag(event.flags, 'repo');
  const parsedRepo = repoSlug ? parseRepoSlug(repoSlug) : null;
  if (repoSlug && !parsedRepo) {
    return { ok: false, error: createGovFailure('Invalid Repo', `Expected owner/repo, received "${repoSlug}".`, HTTP_STATUS.BAD_REQUEST) };
  }

  const tierFlag = getOptionalFlag(event.flags, 'tier');
  if (tierFlag !== undefined && !isVerificationTier(tierFlag)) return { ok: false, error: createGovFailure('Invalid Verification Tier', `--tier must be one of ${VERIFICATION_TIERS.join('|')}.`, HTTP_STATUS.BAD_REQUEST) };
  const stageFlag = getOptionalFlag(event.flags, 'stage');
  if (stageFlag !== undefined && !isVerificationStage(stageFlag)) return { ok: false, error: createGovFailure('Invalid Verification Stage', `--stage must be one of ${VERIFICATION_STAGES.join('|')}.`, HTTP_STATUS.BAD_REQUEST) };
  const floorFlag = getOptionalFlag(event.flags, 'floor');
  if (floorFlag !== undefined && !isVerificationFloor(floorFlag)) return { ok: false, error: createGovFailure('Invalid Verification Floor', `--floor must be one of ${VERIFICATION_FLOORS.join('|')}.`, HTTP_STATUS.BAD_REQUEST) };

  const verifierFlag = getOptionalFlag(event.flags, 'verifier');
  const sourceText = getOptionalFlag(event.flags, 'text');
  const rawDeliveryMode = getOptionalFlag(event.flags, 'delivery-mode');
  if (rawDeliveryMode !== undefined && rawDeliveryMode !== 'live-verified' && rawDeliveryMode !== 'merge-terminal') {
    return { ok: false, error: createGovFailure('Invalid Delivery Mode', '--delivery-mode must be live-verified or merge-terminal.', HTTP_STATUS.BAD_REQUEST) };
  }
  const autoVerifyOnMerge = Boolean(event.flags['auto-verify-on-merge']);

  return {
    ok: true,
    value: {
      eventFlag,
      parsedRepo,
      ...(tierFlag === undefined ? {} : { verificationTier: tierFlag }),
      ...(stageFlag === undefined ? {} : { verificationStage: stageFlag }),
      ...(floorFlag === undefined ? {} : { floorFlag }),
      ...(verifierFlag === undefined ? {} : { verifierFlag }),
      ...(sourceText === undefined ? {} : { sourceText }),
      ...(rawDeliveryMode === undefined ? {} : { deliveryModeFlag: rawDeliveryMode }),
      autoVerifyOnMerge,
    },
  };
};

/** Handles `ticket-delivery` when `--work-items`, `--tracker`, or `--jira-url` targets cross-tracker refs. */
export const handleWorkItemDelivery = async (
  event: GovernanceCliEvent,
  flags: ParsedDeliveryFlags,
): Promise<GovernanceCliResponse> => {
  const workItemFlags = getCsvFlag(event.flags, 'work-items');
  const trackerFlag = getOptionalFlag(event.flags, 'tracker');
  const jiraUrlFlag = getOptionalFlag(event.flags, 'jira-url');
  const refs: WorkItemRef[] = [];

  for (const raw of workItemFlags ?? []) {
    const parsed = parseWorkItemRef(raw, flags.parsedRepo ?? undefined);
    if (!parsed) return createGovFailure('Invalid Work Item', `Cannot parse work item "${raw}".`, HTTP_STATUS.BAD_REQUEST);
    refs.push(parsed);
  }
  if (flags.sourceText) refs.push(...extractDeliveryWorkItemRefs(flags.sourceText, flags.parsedRepo ?? undefined));
  if (refs.length === 0) {
    return createGovFailure('Missing Required Flag', 'ticket-delivery requires --work-items <PROJ-123,#42> or --text.', HTTP_STATUS.BAD_REQUEST);
  }

  const provider: TaskTrackerProvider =
    trackerFlag === 'jira' || trackerFlag === 'github' ? trackerFlag : jiraUrlFlag || refs.some((r) => r.provider === 'jira') ? 'jira' : 'github';
  const rootDir = getOptionalFlag(event.flags, 'root') ?? event.cwd;
  const loaded = await event.services.loadGovernanceConfig(rootDir, getOptionalFlag(event.flags, 'config'));
  const built = createTaskTrackerFromCli(event, loaded.config.ticketSync, provider);
  if (built.error || !built.adapter) {
    return built.error ?? createGovFailure('Tracker Error', 'Failed to initialize task tracker adapter.', HTTP_STATUS.BAD_REQUEST);
  }

  const cfgFloor = flags.verificationStage === 'pre-prod' ? loaded.config.delivery.verification.preProdFloor : loaded.config.delivery.verification.postProdFloor;
  const verificationFloor = flags.floorFlag ?? (cfgFloor !== 'agentic' ? cfgFloor : undefined);
  const deliveryMode = flags.deliveryModeFlag ?? loaded.config.delivery.deliveryMode;
  const autoVerifyOnMerge = Boolean(flags.autoVerifyOnMerge) || deliveryMode === 'merge-terminal';

  const commitSha = getOptionalFlag(event.flags, 'sha');
  const runUrl = getOptionalFlag(event.flags, 'run-url');
  const liveUrl = getOptionalFlag(event.flags, 'live-url');
  const packageSpec = getOptionalFlag(event.flags, 'package');
  const failureReason = getOptionalFlag(event.flags, 'reason');

  const report = await applyWorkItemDeliveryTransitions(built.adapter, refs, flags.eventFlag, {
    ...(commitSha === undefined ? {} : { commitSha }),
    ...(runUrl === undefined ? {} : { runUrl }),
    ...(liveUrl === undefined ? {} : { liveUrl }),
    ...(packageSpec === undefined ? {} : { packageSpec }),
    ...(failureReason === undefined ? {} : { failureReason }),
    ...(flags.verificationTier === undefined ? {} : { verificationTier: flags.verificationTier }),
    ...(flags.verificationStage === undefined ? {} : { verificationStage: flags.verificationStage }),
    ...(flags.verifierFlag === undefined ? {} : { verifier: flags.verifierFlag }),
    ...(verificationFloor === undefined ? {} : { verificationFloor }),
    deliveryMode,
    autoVerifyOnMerge,
    ledgerCommentMarker: loaded.config.delivery.verification.ledgerCommentMarker,
    dryRun: Boolean(event.flags['dry-run']),
  });

  return createGovSuccess(`Applied "${flags.eventFlag}" transition to ${report.results.length} work item(s) via ${provider}`, report);
};
