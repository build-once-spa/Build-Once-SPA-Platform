import { dispatchGovernanceCli } from '@build-once-spa/governance';
import { createFailedResponse } from '../constants/responses.ts';
import {
  checkQualityController,
  configController,
  coverageGateController,
  helpController,
  lintController,
  planOrDeployController,
  prCommentController,
  previewCleanupController,
  rfcScoreController,
  rollbackController,
  stampController,
  stampStaticController,
  verifyController,
} from '../controllers/index.ts';
import { injectDependencies } from '../middleware/injectDependencies.ts';
import { createServices } from '../services/index.ts';
import type {
  CliCommandEvent,
  CliCommandEventWithDeps,
  CliFlags,
  CliMiddleware,
  CliResponseEnvelope,
  CliServices,
} from '../types/dependencies.ts';

export function parseCliFlags(argv: readonly string[]): CliFlags {
  const flags: CliFlags = {};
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

type CliController = (
  event: CliCommandEventWithDeps,
) => Promise<CliResponseEnvelope>;

const COMMAND_CONTROLLERS: Record<string, CliController> = {
  help: helpController,
  '--help': helpController,
  stamp: stampController,
  'stamp-static': stampStaticController,
  plan: planOrDeployController,
  deploy: planOrDeployController,
  'preview-cleanup': previewCleanupController,
  rollback: rollbackController,
  verify: verifyController,
  'pr-comment': prCommentController,
  'check-quality': checkQualityController,
  lint: lintController,
  'coverage-gate': coverageGateController,
  'rfc-score': rfcScoreController,
  config: configController,
};

export function applyCliMiddleware(
  middleware: readonly CliMiddleware[],
  controller: CliController,
): (event: CliCommandEvent) => Promise<CliResponseEnvelope> {
  return async function _executePipeline(
    initialEvent: CliCommandEvent,
  ): Promise<CliResponseEnvelope> {
    let index = -1;
    async function dispatch(
      i: number,
      currentEvent: CliCommandEvent,
    ): Promise<CliResponseEnvelope> {
      if (i <= index) {
        throw new Error('applyCliMiddleware: next() called multiple times');
      }
      index = i;
      const fn = middleware[i];
      if (!fn) {
        const dependencies = currentEvent.dependencies ?? (await createServices());
        return controller({ ...currentEvent, dependencies });
      }
      return fn(currentEvent, (nextEvent) => dispatch(i + 1, nextEvent));
    }

    return dispatch(0, initialEvent);
  };
}

const DELEGATED_GOVERNANCE_COMMANDS = new Set([
  'check-pr',
  'sync-parent-issue',
  'audit-ticket-drift',
  'ticket-delivery',
]);

export async function dispatchCliCommand(
  argv: readonly string[],
  options: { cwd?: string; serviceOverrides?: Partial<CliServices> } = {},
): Promise<CliResponseEnvelope> {
  const [rawCommand, ...rest] = argv;
  const command = rawCommand ?? 'help';

  if (DELEGATED_GOVERNANCE_COMMANDS.has(command)) {
    return dispatchGovernanceCli(argv, options.cwd !== undefined ? { cwd: options.cwd } : {});
  }

  const controller = COMMAND_CONTROLLERS[command];

  if (!controller) {
    return createFailedResponse(
      'Unknown Command',
      `Unknown command "${command}". Run with --help for usage.`,
      404,
    );
  }

  const handler = applyCliMiddleware(
    [injectDependencies(() => createServices(options.serviceOverrides))],
    controller,
  );

  const flags =
    command === 'config' && rest[0] && !rest[0].startsWith('--')
      ? { action: rest[0], ...parseCliFlags(rest.slice(1)) }
      : parseCliFlags(rest);

  return handler({
    command,
    flags,
    cwd: options.cwd ?? process.cwd(),
  });
}
