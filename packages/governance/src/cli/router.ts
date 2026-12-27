import { loadGovernanceConfig } from '../config/loader.ts';
import { runCoverageGate } from '../coverage-gate/coverageGate.ts';
import { runRfcLint } from '../lint/rfcLint.ts';
import { checkRepoQualityContract, evaluatePullRequest } from '../pr/index.ts';
import { runRfcScore } from '../rfc/rfcScoreEngine.ts';
import { loadRfcManifest } from '../rfc/rfcManifestLoader.ts';
import {
  applyClosedIssueDeliveryTransition,
  applyDeliveryTransitionToGithub,
  auditRepoHygiene,
  auditTicketDrift,
  createGitHubTrackerAdapter,
  setupGitHubAppSecrets,
  syncParentIssue,
} from '../tracker/index.ts';
import { handleSetupAppSecrets } from './appSecretsController.ts';
import { handleCheckChangeset } from './changesetController.ts';
import { handleRenderChecklist } from './checklistController.ts';
import { handleContext } from './contextController.ts';
import { handleTicketDelivery } from './deliveryController.ts';
import { handleReconcileTicketStatus } from './deliveryParityController.ts';
import { handleReconcilePriorityScore } from './priorityScoreController.ts';
import { handleSyncPreview } from './previewSyncController.ts';
import { handleCheckDocBudget, handleRepoCommand } from './repoController.ts';
import { handleRfcRules } from './rfcRulesController.ts';
import { handleRunParallel } from './runParallelController.ts';
import { runParallelTasks } from '../parallel/parallelRunner.ts';
import {
  handleCheckQuality,
  handleCoverageGate,
  handleLint,
  handleRfcScore,
} from './governanceControllers.ts';
import { createMcpCommandHandler } from './mcpController.ts';
import { GOVERNANCE_CLI_USAGE, createGovFailure, createGovSuccess } from './responses.ts';
import {
  handleAuditRepoHygiene,
  handleAuditTicketDrift,
  handleCheckPr,
  handleSyncParentIssue,
} from './trackerControllers.ts';
import type {
  GovernanceCliEvent,
  GovernanceCliFlags,
  GovernanceCliResponse,
  GovernanceCliServices,
} from './types.ts';

/** Parses `--key value` and boolean `--flag` CLI arguments into a flat dictionary. */
export function parseGovernanceFlags(argv: readonly string[]): GovernanceCliFlags {
  const flags: GovernanceCliFlags = {};

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token || !token.startsWith('--')) continue;

    const key = token.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith('--')) {
      flags[key] = true;
    } else {
      flags[key] = next;
      i += 1;
    }
  }

  return flags;
}

/** Builds default injectable service implementations for the governance CLI. */
export function createGovernanceServices(
  overrides: Partial<GovernanceCliServices> = {},
): GovernanceCliServices {
  return {
    loadGovernanceConfig,
    runRfcLint,
    runCoverageGate,
    runRfcScore,
    loadRfcManifest,
    checkRepoQualityContract,
    evaluatePullRequest,
    createGitHubTrackerAdapter,
    syncParentIssue,
    auditTicketDrift,
    auditRepoHygiene,
    applyClosedIssueDeliveryTransition,
    applyDeliveryTransitionToGithub,
    setupGitHubAppSecrets,
    runParallelTasks,
    resolveEnv: (name: string) => process.env[name],
    warn: (message: string) => { process.stderr.write(`${message}\n`); },
    ...overrides,
  };
}

type CommandHandler = (event: GovernanceCliEvent) => Promise<GovernanceCliResponse>;

const COMMAND_HANDLERS: Readonly<Record<string, CommandHandler>> = {
  help: async () => createGovSuccess('Usage', { usage: GOVERNANCE_CLI_USAGE }, 200, GOVERNANCE_CLI_USAGE),
  '--help': async () => createGovSuccess('Usage', { usage: GOVERNANCE_CLI_USAGE }, 200, GOVERNANCE_CLI_USAGE),
  lint: handleLint,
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
  'audit-ticket-drift': handleAuditTicketDrift,
  'audit-repo-hygiene': handleAuditRepoHygiene,
  'ticket-delivery': handleTicketDelivery,
  'setup-app-secrets': handleSetupAppSecrets,
  context: handleContext,
  mcp: createMcpCommandHandler((argv, opts) => dispatchGovernanceCli(argv, opts)),
};

/** Dispatches a `build-once-gov` command invocation with injected services. */
export async function dispatchGovernanceCli(
  argv: readonly string[],
  options: { cwd?: string; serviceOverrides?: Partial<GovernanceCliServices> } = {},
): Promise<GovernanceCliResponse> {
  const [rawCommand, ...rest] = argv;
  const command = rawCommand ?? 'help';
  const handler = COMMAND_HANDLERS[command];
  const args: string[] = [];
  for (const token of rest) {
    if (token.startsWith('--')) break;
    args.push(token);
  }

  if (!handler) {
    return createGovFailure(
      'Unknown Command',
      `Unknown governance command "${command}". Run with --help for usage.`,
      404,
    );
  }

  return handler({
    command,
    flags: parseGovernanceFlags(rest.slice(args.length)),
    args,
    rawArgs: rest,
    cwd: options.cwd ?? process.cwd(),
    services: createGovernanceServices(options.serviceOverrides),
  });
}
