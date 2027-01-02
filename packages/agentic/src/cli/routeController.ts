import { resolveAgentTarget } from '../router/resolveAgentTarget.ts';
import type { TaskProfile } from '../router/types.ts';
import {
  formatCompactRouteText,
  formatRouteText,
  parseDataClassification,
  parseFreedomFlag,
  parseQuotaPoolSnapshot,
  parseRoleTier,
  readJsonArgUnknown,
} from './helpers/routeInputParsers.ts';
import { parseRoutingPolicy } from './helpers/routePolicyParser.ts';
import { AGENTIC_CLI_FLAGS } from './constants/cliFlags.ts';
import {
  CLI_RESPONSE_TYPES,
  createCliError,
  createCliOk,
  createCliUsageError,
} from './contextControllerHelpers.ts';
import type { AgenticCliEvent, AgenticCliFlags, AgenticCliResponse } from './types.ts';

const getStringFlag = (flags: AgenticCliFlags, key: string): string | undefined => {
  const value = flags[key];
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
};

/** Handles `build-once-agentic route --role <tier> --data <class> [flags]`. */
export const handleAgenticRoute = async (event: AgenticCliEvent): Promise<AgenticCliResponse> => {
  const role = getStringFlag(event.flags, 'role');
  const roleTier = parseRoleTier(role);
  if (!roleTier) {
    return createCliUsageError('Missing or invalid --role (expected: planner | executor | mechanical).');
  }

  const dataClass = getStringFlag(event.flags, 'data');
  const dataClassification = parseDataClassification(dataClass);
  if (!dataClassification) {
    return createCliUsageError('Missing or invalid --data (expected: public-oss | private-repo | restricted-local).');
  }

  const minFreedom = parseFreedomFlag(getStringFlag(event.flags, 'min-freedom'));
  if (minFreedom === 'invalid') {
    return createCliUsageError('Invalid --min-freedom (expected a number in [0, 1] or F0_HEAVILY_GATED..F3_SOVEREIGN_LOCAL).');
  }

  const rawContextBytes = getStringFlag(event.flags, 'context-bytes');
  const contextBytesRequired = rawContextBytes ? Number(rawContextBytes) : undefined;
  if (contextBytesRequired !== undefined && (!Number.isFinite(contextBytesRequired) || contextBytesRequired < 0)) {
    return createCliUsageError('Invalid --context-bytes (expected a non-negative number).');
  }

  try {
    const poolsArg = getStringFlag(event.flags, 'pools-json');
    const policyArg = getStringFlag(event.flags, 'policy');
    const poolState = parseQuotaPoolSnapshot(readJsonArgUnknown(poolsArg, event.cwd));
    const policy = parseRoutingPolicy(readJsonArgUnknown(policyArg, event.cwd));
    const refusalFrom = getStringFlag(event.flags, 'refusal-from');

    const regionCode = getStringFlag(event.flags, 'region');
    const repo = getStringFlag(event.flags, 'repo');
    const filePath = getStringFlag(event.flags, 'file');
    const taskClass = getStringFlag(event.flags, 'task-class');
    const currentTargetId = getStringFlag(event.flags, 'current-target');

    const task: TaskProfile = {
      roleTier,
      dataClassification,
      ...(contextBytesRequired === undefined ? {} : { contextBytesRequired }),
      ...(minFreedom === undefined ? {} : { minFreedom }),
      ...(regionCode !== undefined ? { regionCode } : {}),
      ...(repo !== undefined ? { repo } : {}),
      ...(filePath !== undefined ? { filePath } : {}),
      ...(taskClass !== undefined ? { taskClass } : {}),
      ...(currentTargetId !== undefined ? { currentTargetId } : {}),
      ...(event.flags['refusal-fallback'] ? { refusalFallback: true } : {}),
      ...(refusalFrom ? { previousRefusalTargetIds: refusalFrom.split(',').map((s) => s.trim()).filter(Boolean) } : {}),
    };

    const route = resolveAgentTarget(task, poolState, policy);
    const json = Boolean(event.flags[AGENTIC_CLI_FLAGS.JSON]);
    const compact = Boolean(event.flags[AGENTIC_CLI_FLAGS.COMPACT]);
    const rawText = json ? undefined : (compact ? formatCompactRouteText(route) : formatRouteText(route));

    if (!route.ok) {
      return createCliError(CLI_RESPONSE_TYPES.NO_ELIGIBLE_TARGET, route.rationale, {
        statusCode: 422,
        exitCode: 1,
        ...(rawText === undefined ? {} : { rawText }),
        data: route,
      });
    }

    return createCliOk(route.rationale, route, rawText === undefined ? {} : { rawText });
  } catch (err: unknown) {
    return createCliUsageError(err instanceof Error ? err.message : String(err));
  }
};
