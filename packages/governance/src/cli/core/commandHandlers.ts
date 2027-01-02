import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { CI_COMPLETENESS_CLI_COMMAND } from '#config/defaults/ciCompletenessCliDefaults.ts';
import { STALE_BASE_CLI_COMMAND } from '#config/defaults/staleBaseCliDefaults.ts';
import { WATCH_CI_CLI_COMMAND } from '#config/defaults/watchCiCliDefaults.ts';
import type { GovMcpDispatcher } from '#mcp/govMcpServer.ts';
import { handleContext } from '../context/contextController.ts';
import { handleFormat } from '../format/formatController.ts';
import { handleCheckChangeset } from '../governance/changesetController.ts';
import { handleCheckCiCompleteness } from '../governance/gate/ciCompletenessController.ts';
import { handleCheckStaleBase } from '../governance/gate/staleBaseController.ts';
import { handleWatchCi } from '../governance/gate/watchCiController.ts';
import { handleCheckBundles } from '../governance/checkBundlesController.ts';
import { handleCheckDeps } from '../governance/checkDepsController.ts';
import { handleRenderChecklist } from '../governance/checklistController.ts';
import { handleCheckQuality, handleCoverageGate, handleLint } from '../governance/governanceControllers.ts';
import { handleImpact } from '../governance/impact/impactController.ts';
import { handleInit } from '../governance/init/initController.ts';
import { createMcpCommandHandler } from '../governance/mcpController.ts';
import { handleAntiMetricsGuardrails } from '../governance/gate/antiMetricsController.ts';
import { handleSophAttribution } from '../governance/gate/sophAttributionController.ts';
import { buildMetricsAndGatesHandlers } from '../governance/metricsAndGatesController.ts';
import { handleMetricsCommand } from '../governance/metricsController.ts';
import { handleSyncPreview } from '../governance/previewSyncController.ts';
import { handleAuditPublishSafety } from '../governance/publishSafetyController.ts';
import { handleAuditLiterals } from '../governance/literalCensus/auditLiteralsController.ts';
import { handleAuditMechanical } from '../governance/auditMechanicalController.ts';
import { handleAuditRules } from '../governance/auditRules/auditRulesController.ts';
import { handleCheckDocBudget, handleRepoCommand } from '../governance/repoController.ts';
import { handleRfcRules } from '../governance/rfcRulesController.ts';
import { handleRfcScore } from '../governance/rfcScoreController.ts';
import { handleWaiversCommand } from '../governance/waivers/waiversController.ts';
import { handleRunParallel } from '../governance/runParallelController.ts';
import { createVerifyAndGateHandlers } from '../governance/gate/verifyAndGateController.ts';
import { handleWorkspaceCommand } from '../governance/workspace/workspaceController.ts';
import { handleSetupAppSecrets } from '../tracker/appSecretsController.ts';
import { handleBoardUpsert } from '../tracker/boardUpsertController.ts';
import { handleTicketDelivery } from '../tracker/deliveryController.ts';
import { handleReconcileTicketStatus } from '../tracker/deliveryParityController.ts';
import { handleSyncParentIssue } from '../tracker/parentSyncController.ts';
import { handleCheckPr } from '../tracker/prCheckController.ts';
import { handleReconcilePriorityScore } from '../tracker/priorityScoreController.ts';
import { handleTicketCreateValidate } from '../tracker/ticketCreationController.ts';
import { handleAuditRepoHygiene, handleAuditTicketDrift } from '../tracker/trackerControllers.ts';
import { GOVERNANCE_CLI_USAGE, createGovSuccess } from './responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from './types.ts';

export type GovernanceCommandHandler = (event: GovernanceCliEvent) => Promise<GovernanceCliResponse>;

/** Builds the command dispatch table mapping CLI subcommand names to controller handlers. */
export const buildGovernanceCommandHandlers = (
  dispatch: GovMcpDispatcher,
): Readonly<Record<string, GovernanceCommandHandler>> => {
  return {
    help: async () => createGovSuccess('Usage', { usage: GOVERNANCE_CLI_USAGE }, HTTP_STATUS.OK, GOVERNANCE_CLI_USAGE),
    '--help': async () => createGovSuccess('Usage', { usage: GOVERNANCE_CLI_USAGE }, HTTP_STATUS.OK, GOVERNANCE_CLI_USAGE),
    init: handleInit,
    lint: handleLint,
    format: handleFormat,
    'check-bundles': handleCheckBundles,
    'check-deps': handleCheckDeps,
    'coverage-gate': handleCoverageGate,
    'rfc-score': handleRfcScore,
    'rfc-rules': handleRfcRules,
    waivers: handleWaiversCommand,
    'check-quality': handleCheckQuality,
    'check-doc-budget': handleCheckDocBudget,
    repo: handleRepoCommand,
    workspace: handleWorkspaceCommand,
    'run-parallel': handleRunParallel,
    'check-changeset': handleCheckChangeset,
    impact: handleImpact,
    [CI_COMPLETENESS_CLI_COMMAND]: handleCheckCiCompleteness,
    [STALE_BASE_CLI_COMMAND]: handleCheckStaleBase,
    [WATCH_CI_CLI_COMMAND]: handleWatchCi,
    'check-pr': handleCheckPr,
    'render-checklist': handleRenderChecklist,
    'sync-preview': handleSyncPreview,
    'sync-parent-issue': handleSyncParentIssue,
    'reconcile-ticket-status': handleReconcileTicketStatus,
    'reconcile-priority-score': handleReconcilePriorityScore,
    'board-upsert': handleBoardUpsert,
    'ticket-create-validate': handleTicketCreateValidate,
    'audit-publish-safety': handleAuditPublishSafety,
    'audit-literals': handleAuditLiterals,
    'audit-mechanical': handleAuditMechanical,
    'audit-rules': handleAuditRules,
    'audit-ticket-drift': handleAuditTicketDrift,
    'audit-repo-hygiene': handleAuditRepoHygiene,
    'ticket-delivery': handleTicketDelivery,
    'setup-app-secrets': handleSetupAppSecrets,
    context: handleContext,
    metrics: handleMetricsCommand,
    'anti-metrics-guardrails': handleAntiMetricsGuardrails,
    'soph-attribution': handleSophAttribution,
    mcp: createMcpCommandHandler(dispatch),
    ...createVerifyAndGateHandlers(),
    ...buildMetricsAndGatesHandlers(),
  };
};
