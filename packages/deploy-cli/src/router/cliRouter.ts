import { dispatchGovernanceCli } from '@build-once-spa/governance/cli';
import { createFailedResponse } from '../constants/responses.ts';
import { checkQualityController } from '../controllers/checkQualityController.ts';
import { configController } from '../controllers/configController.ts';
import { coverageGateController } from '../controllers/coverageGateController.ts';
import { helpController } from '../controllers/helpController.ts';
import { previewCleanupController, rollbackController } from '../controllers/hostingOpsControllers.ts';
import { k8sController } from '../controllers/k8sController.ts';
import { lintController } from '../controllers/lintController.ts';
import { planOrDeployController } from '../controllers/planOrDeployController.ts';
import { prCommentController } from '../controllers/prCommentController.ts';
import { qualifyController } from '../qualify/qualifyController.ts';
import { rfcScoreController } from '../controllers/rfcScoreController.ts';
import { releaseChannelsController } from '../controllers/releaseChannelsController.ts';
import { stampController } from '../controllers/stampController.ts';
import { stampStaticController } from '../controllers/stampStaticController.ts';
import { verifyController } from '../controllers/verifyController.ts';
import { injectDependencies } from '../middleware/injectDependencies.ts';
import { createServices } from '../services/createServices.ts';
import type {
  CliCommandEvent,
  CliCommandEventWithDeps,
  CliMiddleware,
  CliResponseEnvelope,
  CliServices,
} from '../types/dependencies.ts';

export const parseCliFlags = (argv: readonly string[]): Record<string, string | boolean> => {
  const flags: Record<string, string | boolean> = {};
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

type CliController = (event: CliCommandEventWithDeps) => Promise<CliResponseEnvelope>;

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
  qualify: qualifyController,
  'pr-comment': prCommentController,
  'check-quality': checkQualityController,
  lint: lintController,
  'coverage-gate': coverageGateController,
  'rfc-score': rfcScoreController,
  'release-channels': releaseChannelsController,
  config: configController,
  k8s: k8sController,
  'k8s-plan': k8sController,
  'k8s-apply': k8sController,
  'k8s-preview': k8sController,
  'k8s-reap': k8sController,
};

/** Executes a middleware pipeline before invoking the target CLI controller. */
export const applyCliMiddleware = (
  middleware: readonly CliMiddleware[],
  controller: CliController,
): (event: CliCommandEvent) => Promise<CliResponseEnvelope> => {
  return async (initialEvent: CliCommandEvent): Promise<CliResponseEnvelope> => {
    let index = -1;
    const dispatch = async (i: number, currentEvent: CliCommandEvent): Promise<CliResponseEnvelope> => {
      if (i <= index) throw new Error('applyCliMiddleware: next() called multiple times');
      index = i;
      const fn = middleware[i];
      if (!fn) {
        const dependencies = currentEvent.dependencies ?? (await createServices());
        return controller({ ...currentEvent, dependencies });
      }
      return fn(currentEvent, (nextEvent) => dispatch(i + 1, nextEvent));
    };
    return dispatch(0, initialEvent);
  };
};

const DELEGATED_GOVERNANCE_COMMANDS = new Set([
  'check-pr',
  'sync-parent-issue',
  'audit-ticket-drift',
  'ticket-delivery',
]);

/** Dispatches a `build-once-spa` deploy CLI command with middleware and injected services. */
export const dispatchCliCommand = async (
  argv: readonly string[],
  options: { cwd?: string; serviceOverrides?: Partial<CliServices> } = {},
): Promise<CliResponseEnvelope> => {
  const [rawCommand, ...rest] = argv;
  const command = rawCommand ?? 'help';
  if (DELEGATED_GOVERNANCE_COMMANDS.has(command)) {
    return dispatchGovernanceCli(argv, options.cwd !== undefined ? { cwd: options.cwd } : {});
  }

  const controller = COMMAND_CONTROLLERS[command];
  if (!controller) {
    return createFailedResponse('Unknown Command', `Unknown command "${command}". Run with --help for usage.`, 404);
  }

  const handler = applyCliMiddleware([injectDependencies(() => createServices(options.serviceOverrides))], controller);
  const flags =
    (command === 'config' || command === 'k8s') && rest[0] && !rest[0].startsWith('--')
      ? { action: rest[0], ...parseCliFlags(rest.slice(1)) }
      : parseCliFlags(rest);

  return handler({ command, flags, cwd: options.cwd ?? process.cwd() });
};
