import fs from 'node:fs';
import path from 'node:path';
import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import {
  loadContextSources,
  renderContextBody,
  renderForKind,
  resolveRfcPin,
} from '@build-once-spa/governance/context';
import type { ContextSources, RfcPin } from '../context/types.ts';
import { CANONICAL_TASK_CLASSES, CONTEXT_PROFILE_DEFAULTS, isAgenticTaskClass } from '../profiles/constants.ts';
import { evaluateAllContextProfiles, evaluateContextProfile, formatContextProfilesReport } from '../profiles/contextProfiles.ts';
import type { AgenticTaskClass, EvaluatedContextProfile } from '../profiles/types.ts';
import { renderFocusedTaskAdapter } from '../toolFloor/focusedAdapter.ts';
import { AGENTIC_CLI_FLAGS } from './constants/cliFlags.ts';
import { CLI_RESPONSE_TYPES } from './contextControllerHelpers.ts';
import type { AgenticCliEvent, AgenticCliFlags, AgenticCliResponse } from './types.ts';

const getFlag = (flags: AgenticCliFlags, key: string): string | undefined => {
  const value = flags[key];
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
};

/** Evaluates requested `--profile <taskClass|all>` (or all six profiles when `--report` is set). */
export const resolveProfileReports = (
  sources: ContextSources,
  l0Bytes: number,
  profileFlag: string | undefined,
): { readonly ok: true; readonly profiles: readonly EvaluatedContextProfile[]; readonly text: string } | { readonly ok: false; readonly error: string } => {
  if (!profileFlag || profileFlag === 'all') {
    const profiles = evaluateAllContextProfiles(sources, l0Bytes);
    return { ok: true, profiles, text: formatContextProfilesReport(profiles) };
  }

  if (!isAgenticTaskClass(profileFlag)) {
    return { ok: false, error: `Invalid --profile "${profileFlag}". Expected "all" or one of: ${CANONICAL_TASK_CLASSES.join(', ')}.` };
  }

  const profile = evaluateContextProfile(profileFlag, sources, l0Bytes);
  return { ok: true, profiles: [profile], text: formatContextProfilesReport([profile]) };
};

/** Handles `build-once-agentic context render-profile --profile <taskClass> [--kind <kind>] [--out <file>]`. */
export const handleRenderProfile = async (
  event: AgenticCliEvent,
  rootDir: string,
  loaded: Awaited<ReturnType<AgenticCliEvent['services']['loadGovernanceConfig']>>,
): Promise<AgenticCliResponse> => {
  const profileFlag = getFlag(event.flags, 'profile');
  if (!profileFlag || !isAgenticTaskClass(profileFlag)) {
    return {
      statusCode: HTTP_STATUS.BAD_REQUEST,
      ok: false,
      exitCode: 2,
      body: {
        code: HTTP_STATUS.BAD_REQUEST,
        type: CLI_RESPONSE_TYPES.USAGE_ERROR,
        message: `Missing or invalid --profile. Expected one of: ${CANONICAL_TASK_CLASSES.join(', ')}.`,
      },
    };
  }

  const settings = loaded.config.aiContext;
  const sources = loadContextSources(rootDir, settings);
  if (!sources) {
    return {
      statusCode: HTTP_STATUS.BAD_REQUEST,
      ok: false,
      exitCode: 2,
      body: {
        code: HTTP_STATUS.BAD_REQUEST,
        type: CLI_RESPONSE_TYPES.USAGE_ERROR,
        message: 'No .ai/core.md found; run `build-once-agentic context init` first.',
      },
    };
  }

  const pin: RfcPin = await resolveRfcPin(rootDir, settings, loaded.config.rfcScore.rfcRef, event.services.contextManifestLoader);
  const kind = getFlag(event.flags, 'kind') ?? CONTEXT_PROFILE_DEFAULTS.ADAPTER_KIND;
  const taskClass: AgenticTaskClass = profileFlag;
  const rendered = renderFocusedTaskAdapter({
    kind,
    sources,
    pin,
    taskClass,
  });
  const outFlag = getFlag(event.flags, 'out');
  const dryRun = Boolean(event.flags[AGENTIC_CLI_FLAGS.DRY_RUN]);

  if (outFlag && !dryRun) {
    const outPath = path.resolve(rootDir, outFlag);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, rendered.content);
  }

  const json = Boolean(event.flags[AGENTIC_CLI_FLAGS.JSON]);
  const rawText = json ? undefined : outFlag && !dryRun ? `wrote ${outFlag}` : rendered.content;

  return {
    statusCode: HTTP_STATUS.OK,
    ok: true,
    ...(rawText === undefined ? {} : { rawText }),
    body: {
      code: HTTP_STATUS.OK,
      type: CLI_RESPONSE_TYPES.OK,
      message: `Focused adapter rendered (${taskClass})`,
      data: {
        ...rendered,
        kind,
        out: outFlag ?? null,
        dryRun,
      },
    },
  };
};

/** Computes always-loaded L0 byte length for profile evaluation. */
export const measureL0Bytes = (sources: ContextSources, pin: RfcPin, rules?: Parameters<typeof renderContextBody>[2]): number => {
  return Buffer.byteLength(renderForKind(CONTEXT_PROFILE_DEFAULTS.ADAPTER_KIND, renderContextBody(sources, pin, rules)), 'utf8');
};
