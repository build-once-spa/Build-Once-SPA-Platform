import fs from 'node:fs';
import path from 'node:path';
import {
  FREEDOM_TIER_FLOORS,
  resolveAgentTarget,
  type AgentRoleTier,
  type DataClassification,
  type FreedomInput,
  type FreedomTier,
  type QuotaPoolSnapshot,
  type ResolvedAgentRoute,
  type RoutingPolicy,
  type TaskProfile,
} from '../router/index.ts';
import type { AgenticCliEvent, AgenticCliFlags, AgenticCliResponse } from './types.ts';

const VALID_ROLES: readonly AgentRoleTier[] = ['planner', 'executor', 'mechanical'];
const VALID_DATA_CLASSES: readonly DataClassification[] = ['public-oss', 'private-repo', 'restricted-local'];

function getStringFlag(flags: AgenticCliFlags, key: string): string | undefined {
  const value = flags[key];
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
}

function parseFreedomFlag(raw: string | undefined): FreedomInput | undefined | 'invalid' {
  if (!raw) return undefined;
  if (Object.prototype.hasOwnProperty.call(FREEDOM_TIER_FLOORS, raw)) return raw as FreedomTier;

  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0 || num > 1) return 'invalid';

  return num;
}

function loadJsonArg<T>(raw: string | undefined, cwd: string): T | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (trimmed.startsWith('{')) return JSON.parse(trimmed) as T;

  const resolved = path.resolve(cwd, trimmed);
  return JSON.parse(fs.readFileSync(resolved, 'utf8')) as T;
}

function formatRouteText(route: ResolvedAgentRoute): string {
  const lines: string[] = [route.rationale];
  if (route.selected) {
    lines.push(`CLI: ${route.selected.cliHint}`);
    lines.push(`Handoff required: ${route.handoffRequired ? 'yes (update HANDOFF.md)' : 'no'}`);
  }

  if (route.fallbacks.length > 0) {
    lines.push(`Fallbacks: ${route.fallbacks.map((f) => f.id).join(', ')}`);
  }
  if (route.optimizationAdvisory) {
    lines.push(route.optimizationAdvisory.summary);
  }
  if (route.rejected.length > 0) {
    lines.push(`Rejected (${route.rejected.length}): ${route.rejected.map((r) => `${r.targetId}=${r.code}`).join(', ')}`);
  }

  return lines.join('\n');
}

function formatCompactRouteText(route: ResolvedAgentRoute): string {
  if (!route.ok || !route.selected) {
    return `NO_TARGET rejected=${route.rejected.length} (${route.rejected.map((r) => `${r.targetId}=${r.code}`).join(',')})`;
  }

  const adv = route.optimizationAdvisory ? ` | adv: ${route.optimizationAdvisory.summary}` : '';
  return `ROUTE ${route.selected.id} [${route.selected.costClass}/${route.selected.freedomTier}] cli="${route.selected.cliHint}" handoff=${route.handoffRequired ? 'yes' : 'no'}${adv}`;
}

/** Handles `build-once-agentic route --role <tier> --data <class> [flags]`. */
export async function handleAgenticRoute(event: AgenticCliEvent): Promise<AgenticCliResponse> {
  const role = getStringFlag(event.flags, 'role');
  const dataClass = getStringFlag(event.flags, 'data');

  if (!role || !(VALID_ROLES as readonly string[]).includes(role)) {
    return {
      statusCode: 400,
      ok: false,
      exitCode: 2,
      body: { code: 400, type: 'USAGE_ERROR', message: `Missing or invalid --role (expected: ${VALID_ROLES.join(' | ')}).` },
    };
  }

  if (!dataClass || !(VALID_DATA_CLASSES as readonly string[]).includes(dataClass)) {
    return {
      statusCode: 400,
      ok: false,
      exitCode: 2,
      body: { code: 400, type: 'USAGE_ERROR', message: `Missing or invalid --data (expected: ${VALID_DATA_CLASSES.join(' | ')}).` },
    };
  }

  const minFreedom = parseFreedomFlag(getStringFlag(event.flags, 'min-freedom'));
  if (minFreedom === 'invalid') {
    return {
      statusCode: 400,
      ok: false,
      exitCode: 2,
      body: { code: 400, type: 'USAGE_ERROR', message: 'Invalid --min-freedom (expected a number in [0, 1] or F0_HEAVILY_GATED..F3_SOVEREIGN_LOCAL).' },
    };
  }

  const rawContextBytes = getStringFlag(event.flags, 'context-bytes');
  const contextBytesRequired = rawContextBytes ? Number(rawContextBytes) : undefined;
  if (contextBytesRequired !== undefined && (!Number.isFinite(contextBytesRequired) || contextBytesRequired < 0)) {
    return {
      statusCode: 400,
      ok: false,
      exitCode: 2,
      body: { code: 400, type: 'USAGE_ERROR', message: 'Invalid --context-bytes (expected a non-negative number).' },
    };
  }

  try {
    const poolsArg = getStringFlag(event.flags, 'pools-json');
    const policyArg = getStringFlag(event.flags, 'policy');
    const poolState = loadJsonArg<QuotaPoolSnapshot>(poolsArg, event.cwd) ?? { pools: {} };
    const policy = loadJsonArg<RoutingPolicy>(policyArg, event.cwd);
    const refusalFrom = getStringFlag(event.flags, 'refusal-from');

    const task: TaskProfile = {
      roleTier: role as AgentRoleTier,
      dataClassification: dataClass as DataClassification,
      ...(contextBytesRequired === undefined ? {} : { contextBytesRequired }),
      ...(minFreedom === undefined ? {} : { minFreedom }),
      ...(getStringFlag(event.flags, 'region') ? { regionCode: getStringFlag(event.flags, 'region') } : {}),
      ...(getStringFlag(event.flags, 'repo') ? { repo: getStringFlag(event.flags, 'repo') } : {}),
      ...(getStringFlag(event.flags, 'file') ? { filePath: getStringFlag(event.flags, 'file') } : {}),
      ...(getStringFlag(event.flags, 'task-class') ? { taskClass: getStringFlag(event.flags, 'task-class') } : {}),
      ...(getStringFlag(event.flags, 'current-target') ? { currentTargetId: getStringFlag(event.flags, 'current-target') } : {}),
      ...(event.flags['refusal-fallback'] ? { refusalFallback: true } : {}),
      ...(refusalFrom ? { previousRefusalTargetIds: refusalFrom.split(',').map((s) => s.trim()).filter(Boolean) } : {}),
    };

    const route = resolveAgentTarget(task, poolState, policy);
    const json = Boolean(event.flags['json']);
    const compact = Boolean(event.flags['compact']);
    const rawText = json ? undefined : (compact ? formatCompactRouteText(route) : formatRouteText(route));

    if (!route.ok) {
      return {
        statusCode: 422,
        ok: false,
        exitCode: 1,
        ...(rawText === undefined ? {} : { rawText }),
        body: { code: 422, type: 'NO_ELIGIBLE_TARGET', message: route.rationale, data: route },
      };
    }

    return {
      statusCode: 200,
      ok: true,
      ...(rawText === undefined ? {} : { rawText }),
      body: { code: 200, type: 'OK', message: route.rationale, data: route },
    };
  } catch (err: unknown) {
    return {
      statusCode: 400,
      ok: false,
      exitCode: 2,
      body: { code: 400, type: 'USAGE_ERROR', message: err instanceof Error ? err.message : String(err) },
    };
  }
}
