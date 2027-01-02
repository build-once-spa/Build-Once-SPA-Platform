import fs from 'node:fs';
import path from 'node:path';
import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { CANONICAL_TASK_CLASSES, isAgenticTaskClass } from '../profiles/constants.ts';
import { renderToolFloorAdapterSection } from '../toolFloor/focusedAdapter.ts';
import { evaluateMcpToolAccess, filterMcpToolsForTaskClass, resolveToolFloorProfile } from '../toolFloor/toolFloorPolicy.ts';
import type { McpToolDescriptor } from '../toolFloor/types.ts';
import { AGENTIC_CLI_FLAGS } from './constants/cliFlags.ts';
import { CLI_RESPONSE_TYPES } from './contextControllerHelpers.ts';
import type { AgenticCliEvent, AgenticCliFlags, AgenticCliResponse } from './types.ts';

const getFlag = (flags: AgenticCliFlags, key: string): string | undefined => {
  const value = flags[key];
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
};

const loadToolsJson = (raw: string, cwd: string): readonly McpToolDescriptor[] => {
  const trimmed = raw.trim();
  const parsed: unknown = trimmed.startsWith('[')
    ? JSON.parse(trimmed)
    : JSON.parse(fs.readFileSync(path.resolve(cwd, trimmed), 'utf8'));

  if (!Array.isArray(parsed)) {
    throw new Error('--tools-json must be a JSON array of McpToolDescriptor objects.');
  }

  return parsed.filter(
    (item): item is McpToolDescriptor =>
      Boolean(item && typeof item === 'object' && 'name' in item && typeof item.name === 'string'),
  );
};

const usageError = (message: string): AgenticCliResponse => {
  return {
    statusCode: HTTP_STATUS.BAD_REQUEST,
    ok: false,
    exitCode: 2,
    body: {
      code: HTTP_STATUS.BAD_REQUEST,
      type: CLI_RESPONSE_TYPES.USAGE_ERROR,
      message,
    },
  };
};

/** Handles `build-once-agentic tool-floor --task-class <cls> [--tools-json <json|file>] [--check-tool <name>] [--render-adapter] [--kill-switch] [--json]`. */
export const handleAgenticToolFloor = async (event: AgenticCliEvent): Promise<AgenticCliResponse> => {
  const taskClass = getFlag(event.flags, 'task-class');
  if (!taskClass || !isAgenticTaskClass(taskClass)) {
    return usageError(`Missing or invalid --task-class. Expected one of: ${CANONICAL_TASK_CLASSES.join(', ')}.`);
  }

  const json = Boolean(event.flags[AGENTIC_CLI_FLAGS.JSON]);
  const killSwitchActive = Boolean(event.flags['kill-switch']) || process.env['AGENTIC_KILL_SWITCH'] === '1';

  try {
    const profile = resolveToolFloorProfile(taskClass);
    const checkTool = getFlag(event.flags, 'check-tool');

    if (checkTool) {
      const decision = evaluateMcpToolAccess({ name: checkTool }, taskClass, { killSwitchActive });
      const rawText = json ? undefined : `${decision.allowed ? 'ALLOWED' : 'DENIED'} ${checkTool} (${taskClass}): ${decision.reason}`;
      if (!decision.allowed) {
        return {
          statusCode: HTTP_STATUS.FORBIDDEN,
          ok: false,
          exitCode: 1,
          ...(rawText === undefined ? {} : { rawText }),
          body: {
            code: HTTP_STATUS.FORBIDDEN,
            type: 'TOOL_DENIED',
            message: decision.reason,
            data: {
              taskClass,
              tool: checkTool,
              killSwitchActive,
              ...decision,
            },
          },
        };
      }

      return {
        statusCode: HTTP_STATUS.OK,
        ok: true,
        ...(rawText === undefined ? {} : { rawText }),
        body: {
          code: HTTP_STATUS.OK,
          type: CLI_RESPONSE_TYPES.OK,
          message: decision.reason,
          data: {
            taskClass,
            tool: checkTool,
            killSwitchActive,
            ...decision,
          },
        },
      };
    }

    const toolsArg = getFlag(event.flags, 'tools-json');
    const filtered = toolsArg ? filterMcpToolsForTaskClass(loadToolsJson(toolsArg, event.cwd), taskClass, { killSwitchActive }) : null;
    const compact = Boolean(event.flags[AGENTIC_CLI_FLAGS.COMPACT]);
    const adapterMarkdown = event.flags['render-adapter'] ? renderToolFloorAdapterSection(taskClass) : undefined;

    const compactLine = filtered
      ? `TOOL_FLOOR ${taskClass} exposed=${filtered.exposedTools.length} blocked=${filtered.blockedTools.length} ks=${killSwitchActive ? 'on' : 'off'}`
      : `TOOL_FLOOR ${taskClass} allow=[${profile.allowedCapabilities.join(',')}] deny=[${profile.deniedCapabilities.join(',')}] ks=${killSwitchActive ? 'on' : 'off'}`;

    const summaryText = compact
      ? compactLine
      : (adapterMarkdown
        ?? (filtered
          ? `Tool floor (${taskClass}): ${filtered.exposedTools.length} exposed, ${filtered.blockedTools.length} blocked`
          : renderToolFloorAdapterSection(taskClass)));

    return {
      statusCode: HTTP_STATUS.OK,
      ok: true,
      ...(json ? {} : { rawText: summaryText }),
      body: {
        code: HTTP_STATUS.OK,
        type: CLI_RESPONSE_TYPES.OK,
        message: `Tool floor resolved (${taskClass})`,
        data: {
          profile,
          killSwitchActive,
          filtered,
          ...(adapterMarkdown ? { adapterMarkdown } : {}),
        },
      },
    };
  } catch (err: unknown) {
    return usageError(err instanceof Error ? err.message : String(err));
  }
};
