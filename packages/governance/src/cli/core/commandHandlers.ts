import type { GovMcpDispatcher } from '#mcp/index.ts';
import { handleContext } from '../context/index.ts';
import {
  createMcpCommandHandler,
  handleAuditPublishSafety,
  handleCheckChangeset,
  handleCheckDeps,
  handleCheckDocBudget,
  handleCheckQuality,
  handleCoverageGate,
  handleLint,
  handleRenderChecklist,
  handleRepoCommand,
  handleRfcRules,
  handleRfcScore,
  handleRunParallel,
  handleSyncPreview,
} from '../governance/index.ts';
import {
  handleAuditRepoHygiene,
  handleAuditTicketDrift,
  handleBoardUpsert,
  handleCheckPr,
  handleReconcilePriorityScore,
  handleReconcileTicketStatus,
  handleSetupAppSecrets,
  handleSyncParentIssue,
  handleTicketCreateValidate,
  handleTicketDelivery,
} from '../tracker/index.ts';
import { GOVERNANCE_CLI_USAGE, createGovSuccess } from './responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from './types.ts';

export type GovernanceCommandHandler = (event: GovernanceCliEvent) => Promise<GovernanceCliResponse>;

/** Builds the command dispatch table mapping CLI subcommand names to controller handlers. */
export function buildGovernanceCommandHandlers(
  dispatch: GovMcpDispatcher,
): Readonly<Record<string, GovernanceCommandHandler>> {
  return {
    help: async () => createGovSuccess('Usage', { usage: GOVERNANCE_CLI_USAGE }, 200, GOVERNANCE_CLI_USAGE),
    '--help': async () => createGovSuccess('Usage', { usage: GOVERNANCE_CLI_USAGE }, 200, GOVERNANCE_CLI_USAGE),
    lint: handleLint,
    'check-deps': handleCheckDeps,
    'coverage-gate': handleCoverageGate,
    'rfc-score': handleRfcScore,
    'rfc-rules': handleRfcRules,
    'check-quality': handleCheckQuality,
    'check-doc-budget': handleCheckDocBudget,
    repo: handleRepoCommand,
    'run-parallel': handleRunParallel,
    'check-changeset': handleCheckChangeset,
    'check-pr': handleCheckPr,
    'render-checklist': handleRenderChecklist,
    'sync-preview': handleSyncPreview,
    'sync-parent-issue': handleSyncParentIssue,
    'reconcile-ticket-status': handleReconcileTicketStatus,
    'reconcile-priority-score': handleReconcilePriorityScore,
    'board-upsert': handleBoardUpsert,
    'ticket-create-validate': handleTicketCreateValidate,
    'audit-publish-safety': handleAuditPublishSafety,
    'audit-ticket-drift': handleAuditTicketDrift,
    'audit-repo-hygiene': handleAuditRepoHygiene,
    'ticket-delivery': handleTicketDelivery,
    'setup-app-secrets': handleSetupAppSecrets,
    context: handleContext,
    mcp: createMcpCommandHandler(dispatch),
  };
}
