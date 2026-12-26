import {
  DELIVERY_EVENTS,
  VERIFICATION_FLOORS,
  VERIFICATION_STAGES,
  VERIFICATION_TIERS,
  applyWorkItemDeliveryTransitions,
  createGitHubAppTokenProvider,
  extractDeliveryWorkItemRefs,
  isVerificationFloor,
  isVerificationStage,
  isVerificationTier,
  parseWorkItemRef,
  resolveBoardSyncPolicy,
} from '../tracker/index.ts';
import type {
  DeliveryEvent,
  TaskTrackerProvider,
  VerificationFloor,
  VerificationStage,
  VerificationTier,
  WorkItemRef,
} from '../tracker/index.ts';
import { getCsvFlag, getOptionalFlag, parseRepoSlug } from './flagUtils.ts';
import { checkGovernanceKillSwitch } from './killSwitch.ts';
import { createGovFailure, createGovSuccess } from './responses.ts';
import { createTaskTrackerFromCli } from './taskTrackerFactory.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from './types.ts';

function isDeliveryEvent(value: string): value is DeliveryEvent {
  return (DELIVERY_EVENTS as readonly string[]).includes(value);
}

function parseIssueNumbers(rawList: readonly string[] | undefined): number[] | null {
  if (!rawList || rawList.length === 0) return [];

  const parsed: number[] = [];
  for (const item of rawList) {
    if (!/^\d+$/.test(item)) return null;
    const num = Number(item);
    if (!Number.isSafeInteger(num) || num <= 0) return null;
    parsed.push(num);
  }

  return parsed;
}

/** Handles `build-once-gov ticket-delivery` for deterministic 5-state issue lifecycle transitions. */
export async function handleTicketDelivery(
  event: GovernanceCliEvent,
): Promise<GovernanceCliResponse> {
  const blocked = checkGovernanceKillSwitch(event, 'ticket-delivery');
  if (blocked) return blocked;

  const eventFlag = getOptionalFlag(event.flags, 'event');
  if (!eventFlag || !isDeliveryEvent(eventFlag)) {
    return createGovFailure(
      'Invalid Delivery Event',
      `ticket-delivery requires --event <${DELIVERY_EVENTS.join('|')}>.`,
      400,
    );
  }

  const repoSlug = getOptionalFlag(event.flags, 'repo');
  const parsedRepo = repoSlug ? parseRepoSlug(repoSlug) : null;
  if (repoSlug && !parsedRepo) {
    return createGovFailure('Invalid Repo', `Expected owner/repo, received "${repoSlug}".`, 400);
  }

  const tierFlag = getOptionalFlag(event.flags, 'tier');
  if (tierFlag && !isVerificationTier(tierFlag)) {
    return createGovFailure('Invalid Verification Tier', `--tier must be one of ${VERIFICATION_TIERS.join('|')}.`, 400);
  }

  const stageFlag = getOptionalFlag(event.flags, 'stage');
  if (stageFlag && !isVerificationStage(stageFlag)) {
    return createGovFailure('Invalid Verification Stage', `--stage must be one of ${VERIFICATION_STAGES.join('|')}.`, 400);
  }

  const floorFlag = getOptionalFlag(event.flags, 'floor');
  if (floorFlag && !isVerificationFloor(floorFlag)) {
    return createGovFailure('Invalid Verification Floor', `--floor must be one of ${VERIFICATION_FLOORS.join('|')}.`, 400);
  }

  const verifierFlag = getOptionalFlag(event.flags, 'verifier');
  const verificationTier = tierFlag as VerificationTier | undefined;
  const verificationStage = stageFlag as VerificationStage | undefined;

  const workItemFlags = getCsvFlag(event.flags, 'work-items');
  const trackerFlag = getOptionalFlag(event.flags, 'tracker');
  const jiraUrlFlag = getOptionalFlag(event.flags, 'jira-url');
  const sourceText = getOptionalFlag(event.flags, 'text');
  const useWorkItems = Boolean(workItemFlags?.length || trackerFlag || jiraUrlFlag);

  if (useWorkItems) {
    const refs: WorkItemRef[] = [];
    for (const raw of workItemFlags ?? []) {
      const parsed = parseWorkItemRef(raw, parsedRepo ?? undefined);
      if (!parsed) return createGovFailure('Invalid Work Item', `Cannot parse work item "${raw}".`, 400);
      refs.push(parsed);
    }
    if (sourceText) refs.push(...extractDeliveryWorkItemRefs(sourceText, parsedRepo ?? undefined));
    if (refs.length === 0) {
      return createGovFailure('Missing Required Flag', 'ticket-delivery requires --work-items <PROJ-123,#42> or --text.', 400);
    }

    const provider: TaskTrackerProvider =
      trackerFlag === 'jira' || trackerFlag === 'github'
        ? trackerFlag
        : jiraUrlFlag || refs.some((r) => r.provider === 'jira')
          ? 'jira'
          : 'github';
    const rootDir = getOptionalFlag(event.flags, 'root') ?? event.cwd;
    const loaded = await event.services.loadGovernanceConfig(rootDir, getOptionalFlag(event.flags, 'config'));
    const built = createTaskTrackerFromCli(event, loaded.config.ticketSync, provider);
    if (built.error || !built.adapter) return built.error!;

    const cfgFloor = verificationStage === 'pre-prod'
      ? loaded.config.delivery.verification.preProdFloor
      : loaded.config.delivery.verification.postProdFloor;
    const verificationFloor = (floorFlag as VerificationFloor | undefined) ?? (cfgFloor !== 'agentic' ? cfgFloor : undefined);
    const report = await applyWorkItemDeliveryTransitions(built.adapter, refs, eventFlag, {
      commitSha: getOptionalFlag(event.flags, 'sha'), runUrl: getOptionalFlag(event.flags, 'run-url'),
      liveUrl: getOptionalFlag(event.flags, 'live-url'), packageSpec: getOptionalFlag(event.flags, 'package'),
      failureReason: getOptionalFlag(event.flags, 'reason'), verificationTier, verificationStage,
      verifier: verifierFlag, verificationFloor,
      ledgerCommentMarker: loaded.config.delivery.verification.ledgerCommentMarker,
      dryRun: Boolean(event.flags['dry-run']),
    });

    return createGovSuccess(`Applied "${eventFlag}" transition to ${report.results.length} work item(s) via ${provider}`, report);
  }

  if (!parsedRepo) {
    return createGovFailure(
      'Missing Required Flag',
      'ticket-delivery requires --repo <owner/repo> or --work-items <PROJ-123,...>.',
      400,
    );
  }

  const issues = parseIssueNumbers(getCsvFlag(event.flags, 'issues'));
  if (issues === null) {
    return createGovFailure(
      'Invalid Issues Flag',
      '--issues must be a comma-separated list of positive integers (e.g. --issues 12,18).',
      400,
    );
  }

  const fromCommit = getOptionalFlag(event.flags, 'from-commit');
  const pendingProd = Boolean(event.flags['pending-prod']);
  if (issues.length === 0 && !sourceText && !fromCommit && !pendingProd) {
    return createGovFailure(
      'Missing Required Flag',
      'ticket-delivery requires --issues <1,2>, --text <str>, --from-commit <sha>, or --pending-prod.',
      400,
    );
  }

  const rootDir = getOptionalFlag(event.flags, 'root') ?? event.cwd;
  const loaded = await event.services.loadGovernanceConfig(rootDir, getOptionalFlag(event.flags, 'config'));
  const cfg = loaded.config.ticketSync;

  const apiBaseUrl = getOptionalFlag(event.flags, 'api-base-url') ?? cfg.apiBaseUrl;
  const explicitToken = getOptionalFlag(event.flags, 'token');
  const appId = getOptionalFlag(event.flags, 'app-id') ?? event.services.resolveEnv('GOV_APP_ID');
  const appPrivateKey = event.services.resolveEnv('GOV_APP_PRIVATE_KEY');

  const getToken = !explicitToken && appId && appPrivateKey
    ? createGitHubAppTokenProvider({ appId, privateKeyPem: appPrivateKey, apiBaseUrl, timeoutMs: cfg.timeoutMs })
    : undefined;
  const fallbackToken =
    explicitToken ??
    event.services.resolveEnv('SYNC_TOKEN') ??
    event.services.resolveEnv('GH_TOKEN') ??
    event.services.resolveEnv('GITHUB_TOKEN');
  const token = getToken ? undefined : fallbackToken;

  const extraProjectIds = [
    ...(event.services.resolveEnv('GOV_PROJECT_IDS') ?? '').split(',').map((s) => s.trim()).filter(Boolean),
    ...(cfg.projectBoard?.projectId ? [cfg.projectBoard.projectId] : []),
    ...(cfg.projectBoard?.projectIds ?? []),
  ];
  const boardPolicy = resolveBoardSyncPolicy(cfg.projectBoard);

  const cfgFloor = verificationStage === 'pre-prod'
    ? loaded.config.delivery.verification.preProdFloor
    : loaded.config.delivery.verification.postProdFloor;
  const verificationFloor = (floorFlag as VerificationFloor | undefined) ?? (cfgFloor !== 'agentic' ? cfgFloor : undefined);

  if (event.flags['resolve-closing-prs']) {
    if (eventFlag !== 'pr-merged') {
      return createGovFailure('Invalid Event For Closing-PR Resolution', '--resolve-closing-prs requires --event pr-merged.', 400);
    }
    const [issueNumber] = issues;
    if (issues.length !== 1 || issueNumber === undefined) {
      return createGovFailure('Invalid Issues Flag', '--resolve-closing-prs requires exactly one --issues <N> value.', 400);
    }

    const resolved = await event.services.applyClosedIssueDeliveryTransition({
      owner: parsedRepo.owner,
      repo: parsedRepo.repo,
      issueNumber,
      runUrl: getOptionalFlag(event.flags, 'run-url'),
      dryRun: Boolean(event.flags['dry-run']),
      token,
      fallbackToken,
      extraProjectIds,
      boardPolicy,
      getToken,
      apiBaseUrl,
      graphqlUrl: cfg.graphqlUrl,
      timeoutMs: cfg.timeoutMs,
      ledgerCommentMarker: loaded.config.delivery.verification.ledgerCommentMarker,
    });

    if (resolved.skipped) {
      return createGovSuccess(`Closed-issue delivery sync skipped (${resolved.skipped}) for #${issueNumber} in ${parsedRepo.owner}/${parsedRepo.repo}`, resolved);
    }
    return createGovSuccess(`Applied closing-PR pr-merged transition to issue #${issueNumber} in ${parsedRepo.owner}/${parsedRepo.repo}`, resolved);
  }

  const report = await event.services.applyDeliveryTransitionToGithub({
    owner: parsedRepo.owner, repo: parsedRepo.repo, event: eventFlag, issues, sourceText,
    fromCommitSha: fromCommit, includePendingProd: pendingProd,
    commitSha: getOptionalFlag(event.flags, 'sha'), runUrl: getOptionalFlag(event.flags, 'run-url'),
    liveUrl: getOptionalFlag(event.flags, 'live-url'), packageSpec: getOptionalFlag(event.flags, 'package'),
    failureReason: getOptionalFlag(event.flags, 'reason'), verificationTier, verificationStage,
    verifier: verifierFlag, verificationFloor,
    ledgerCommentMarker: loaded.config.delivery.verification.ledgerCommentMarker,
    dryRun: Boolean(event.flags['dry-run']), token, fallbackToken, extraProjectIds, boardPolicy, getToken, apiBaseUrl, graphqlUrl: cfg.graphqlUrl, timeoutMs: cfg.timeoutMs,
  });

  return createGovSuccess(`Applied "${eventFlag}" transition to ${report.results.length} issue(s) in ${report.repo}`, report);
}
