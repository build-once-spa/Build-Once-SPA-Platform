import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { loadGovernanceConfig } from '#config/loader.ts';
import { runCoverageGate } from '#coverage-gate/coverageGate.ts';
import { analyzeWorkspaceDependencyDepth } from '#lint/dependencyDepthCheck.ts';
import { runRfcLint } from '#lint/rfcLint.ts';
import { runParallelTasks } from '#parallel/parallelRunner.ts';
import { checkRepoQualityContract } from '#pr/prContract.ts';
import { evaluatePullRequest } from '#pr/prGate.ts';
import { loadRfcManifest } from '#rfc/rfcManifestLoader.ts';
import { runRfcScore } from '#rfc/score/rfcScoreEngine.ts';
import {
  applyClosedIssueDeliveryTransition,
  applyDeliveryTransitionToGithub,
  auditRepoHygiene,
  auditTicketDrift,
  createGitHubTrackerAdapter,
  setupGitHubAppSecrets,
  syncParentIssue,
} from '#tracker/index.ts';
import { buildGovernanceCommandHandlers } from './commandHandlers.ts';
import { createGovFailure } from './responses.ts';
import type {
  GovernanceCliEvent,
  GovernanceCliFlags,
  GovernanceCliResponse,
  GovernanceCliServices,
} from './types.ts';

/** Parses `--key value` and boolean `--flag` CLI arguments into a flat dictionary. */
export const parseGovernanceFlags = (argv: readonly string[]): GovernanceCliFlags => {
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
};

/** Builds default injectable service implementations for the governance CLI. */
export const createGovernanceServices = (
  overrides: Partial<GovernanceCliServices> = {},
): GovernanceCliServices => {
  return {
    loadGovernanceConfig,
    runRfcLint,
    analyzeWorkspaceDependencyDepth,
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
};

const COMMAND_HANDLERS = buildGovernanceCommandHandlers((argv, opts) =>
  dispatchGovernanceCli(argv, opts),
);

/** Dispatches a `build-once-gov` command invocation with injected services. */
export const dispatchGovernanceCli = async (
  argv: readonly string[],
  options: { cwd?: string; serviceOverrides?: Partial<GovernanceCliServices> } = {},
): Promise<GovernanceCliResponse> => {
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
      HTTP_STATUS.NOT_FOUND,
    );
  }

  const event: GovernanceCliEvent = {
    command,
    flags: parseGovernanceFlags(rest.slice(args.length)),
    args,
    rawArgs: rest,
    cwd: options.cwd ?? process.cwd(),
    services: createGovernanceServices(options.serviceOverrides),
  };

  return handler(event);
};
