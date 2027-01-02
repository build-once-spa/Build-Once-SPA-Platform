import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { getCsvFlag, getOptionalFlag } from '../core/flagUtils.ts';
import { GOV_CLI_FLAG } from '../core/govCliFlagEnums.ts';
import { checkGovernanceKillSwitch } from '../core/killSwitch.ts';
import { CLI_ERROR_TYPE, createGovFailure, createGovSuccess } from '../core/responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from '../core/types.ts';
import { parseIssueNumbers, resolveDeliveryGithubContext } from './deliveryAuthHelpers.ts';
import { handleWorkItemDelivery, validateDeliveryFlags } from './deliveryWorkItemHandler.ts';

/** Handles `build-once-gov ticket-delivery` for deterministic 5-state issue lifecycle transitions. */
export const handleTicketDelivery = async (
  event: GovernanceCliEvent,
): Promise<GovernanceCliResponse> => {
  const blocked = checkGovernanceKillSwitch(event, 'ticket-delivery');
  if (blocked) return blocked;

  const validated = validateDeliveryFlags(event);
  if (!validated.ok) return validated.error;
  const flags = validated.value;

  if (getCsvFlag(event.flags, 'work-items')?.length || getOptionalFlag(event.flags, 'tracker') || getOptionalFlag(event.flags, 'jira-url')) {
    return handleWorkItemDelivery(event, flags);
  }
  if (!flags.parsedRepo) {
    return createGovFailure(CLI_ERROR_TYPE.MISSING_REQUIRED_FLAG, 'ticket-delivery requires --repo <owner/repo> or --work-items <PROJ-123,...>.', HTTP_STATUS.BAD_REQUEST);
  }

  const issues = parseIssueNumbers(getCsvFlag(event.flags, 'issues'));
  if (issues === null) {
    return createGovFailure('Invalid Issues Flag', '--issues must be a comma-separated list of positive integers (e.g. --issues 12,18).', HTTP_STATUS.BAD_REQUEST);
  }

  const fromCommit = getOptionalFlag(event.flags, 'from-commit');
  const pendingProd = Boolean(event.flags['pending-prod']);
  if (issues.length === 0 && !flags.sourceText && !fromCommit && !pendingProd) {
    return createGovFailure(CLI_ERROR_TYPE.MISSING_REQUIRED_FLAG, 'ticket-delivery requires --issues <1,2>, --text <str>, --from-commit <sha>, or --pending-prod.', HTTP_STATUS.BAD_REQUEST);
  }

  const rootDir = getOptionalFlag(event.flags, GOV_CLI_FLAG.ROOT) ?? event.cwd;
  const loaded = await event.services.loadGovernanceConfig(rootDir, getOptionalFlag(event.flags, GOV_CLI_FLAG.CONFIG));
  const ctx = resolveDeliveryGithubContext(event, loaded.config);
  const cfgFloor = flags.verificationStage === 'pre-prod'
    ? loaded.config.delivery.verification.preProdFloor
    : loaded.config.delivery.verification.postProdFloor;

  const verificationFloor = flags.floorFlag ?? (cfgFloor !== 'agentic' ? cfgFloor : undefined);
  const deliveryMode = flags.deliveryModeFlag ?? loaded.config.delivery.deliveryMode;
  const autoVerifyOnMerge = Boolean(flags.autoVerifyOnMerge) || deliveryMode === 'merge-terminal';
  const runUrl = getOptionalFlag(event.flags, 'run-url');

  if (event.flags['resolve-closing-prs']) {
    if (flags.eventFlag !== 'pr-merged') {
      return createGovFailure('Invalid Event For Closing-PR Resolution', '--resolve-closing-prs requires --event pr-merged.', HTTP_STATUS.BAD_REQUEST);
    }
    const [issueNumber] = issues;
    if (issues.length !== 1 || issueNumber === undefined) {
      return createGovFailure('Invalid Issues Flag', '--resolve-closing-prs requires exactly one --issues <N> value.', HTTP_STATUS.BAD_REQUEST);
    }

    const resolved = await event.services.applyClosedIssueDeliveryTransition({
      owner: flags.parsedRepo.owner,
      repo: flags.parsedRepo.repo,
      issueNumber,
      ...(runUrl === undefined ? {} : { runUrl }),
      dryRun: Boolean(event.flags['dry-run']),
      ...(ctx.token === undefined ? {} : { token: ctx.token }),
      ...(ctx.fallbackToken === undefined ? {} : { fallbackToken: ctx.fallbackToken }),
      extraProjectIds: ctx.extraProjectIds,
      boardPolicy: ctx.boardPolicy,
      ...(ctx.getToken === undefined ? {} : { getToken: ctx.getToken }),
      apiBaseUrl: ctx.apiBaseUrl,
      graphqlUrl: ctx.graphqlUrl,
      timeoutMs: ctx.timeoutMs,
      ledgerCommentMarker: loaded.config.delivery.verification.ledgerCommentMarker,
      deliveryMode,
      autoVerifyOnMerge,
    });

    if (resolved.skipped) {
      return createGovSuccess(`Closed-issue delivery sync skipped (${resolved.skipped}) for #${issueNumber} in ${flags.parsedRepo.owner}/${flags.parsedRepo.repo}`, resolved);
    }
    return createGovSuccess(`Applied closing-PR pr-merged transition to issue #${issueNumber} in ${flags.parsedRepo.owner}/${flags.parsedRepo.repo}`, resolved);
  }

  const commitSha = getOptionalFlag(event.flags, 'sha');
  const liveUrl = getOptionalFlag(event.flags, 'live-url');
  const packageSpec = getOptionalFlag(event.flags, 'package');
  const failureReason = getOptionalFlag(event.flags, 'reason');

  const report = await event.services.applyDeliveryTransitionToGithub({
    owner: flags.parsedRepo.owner,
    repo: flags.parsedRepo.repo,
    event: flags.eventFlag,
    issues,
    ...(flags.sourceText === undefined ? {} : { sourceText: flags.sourceText }),
    ...(fromCommit === undefined ? {} : { fromCommitSha: fromCommit }),
    includePendingProd: pendingProd,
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
    ...(ctx.token === undefined ? {} : { token: ctx.token }),
    ...(ctx.fallbackToken === undefined ? {} : { fallbackToken: ctx.fallbackToken }),
    extraProjectIds: ctx.extraProjectIds,
    boardPolicy: ctx.boardPolicy,
    ...(ctx.getToken === undefined ? {} : { getToken: ctx.getToken }),
    apiBaseUrl: ctx.apiBaseUrl,
    graphqlUrl: ctx.graphqlUrl,
    timeoutMs: ctx.timeoutMs,
  });

  return createGovSuccess(`Applied "${flags.eventFlag}" transition to ${report.results.length} issue(s) in ${report.repo}`, report);
};
