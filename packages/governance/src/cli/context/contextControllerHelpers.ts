import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import fs from 'node:fs';
import path from 'node:path';
import { buildHandoff, writeHandoff } from '#context/contextHandoff.ts';
import { resolveRfcPin } from '#context/contextPins.ts';
import { renderContextBody, renderForKind } from '#context/contextRender.ts';
import { buildContextReport, type ContextReport } from '#context/contextReport.ts';
import { loadContextSources } from '#context/contextSource.ts';
import { resolveContextRule } from '#context/rules/contextRuleResolve.ts';
import { getOptionalFlag } from '../core/flagUtils.ts';
import { createGovFailure, createGovSuccess } from '../core/responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from '../core/types.ts';

const DEPRECATION_META = {
  deprecated: true,
  sunsetVersion: '0.2.0',
  replacement: 'build-once-agentic context',
} as const;

/** Exit code contract for `context`: 0 ok, 1 findings, 2 usage/config error. */
export const contextUsageError = (message: string): GovernanceCliResponse => ({
  ...createGovFailure('Context Usage Error', message, HTTP_STATUS.BAD_REQUEST),
  exitCode: 2,
});

export const withContextExit = (
  response: GovernanceCliResponse,
  exitCode: number,
): GovernanceCliResponse => ({ ...response, exitCode });

export const buildContextStatusReport = async (
  event: GovernanceCliEvent,
  rootDir: string,
  loaded: Awaited<ReturnType<GovernanceCliEvent['services']['loadGovernanceConfig']>>,
): Promise<ContextReport | null> => {
  const settings = loaded.config.aiContext;
  const sources = loadContextSources(rootDir, settings);
  if (!sources) return null;

  const pin = await resolveRfcPin(rootDir, settings, loaded.config.rfcScore.rfcRef, event.services.contextManifestLoader);
  const l0 = Buffer.byteLength(renderForKind('agents-md', renderContextBody(sources, pin, settings.rules)), 'utf8');

  return buildContextReport(rootDir, settings, sources, l0);
};

export const formatContextFindings = (
  findings: readonly { severity: string; code: string; path: string; message: string }[],
): string => {
  if (findings.length === 0) return 'context check: 0 findings, 0 drift.';

  return findings.map((f) => `${f.severity.toUpperCase()} ${f.code} ${f.path}: ${f.message}`).join('\n');
};

/** Handles `build-once-gov context rule resolve <ID>`. */
export const handleContextRuleSubcommand = async (
  event: GovernanceCliEvent,
  rootDir: string,
  loaded: Awaited<ReturnType<GovernanceCliEvent['services']['loadGovernanceConfig']>>,
  json: boolean,
): Promise<GovernanceCliResponse> => {
  const action = event.args?.[1];
  const requestedId = event.args?.[2] ?? getOptionalFlag(event.flags, 'id');
  if (action !== 'resolve' || !requestedId) {
    return contextUsageError('Usage: build-once-gov context rule resolve <ID> [--root <dir>] [--config <path>] [--examples] [--compact] [--json]');
  }

  const outcome = await resolveContextRule({
    rootDir,
    settings: loaded.config.aiContext,
    rfcScoreRef: loaded.config.rfcScore.rfcRef,
    requestedId,
    compact: Boolean(event.flags['compact']),
    examples: Boolean(event.flags['examples']),
    ...(event.services.contextManifestLoader === undefined ? {} : { loadManifest: event.services.contextManifestLoader }),
  });
  const raw = json ? undefined : outcome.rawText;
  if (outcome.ok) {
    return { ...createGovSuccess(outcome.message, outcome.data, HTTP_STATUS.OK), ...(raw === undefined ? {} : { rawText: raw }) };
  }

  const failed = createGovFailure('Rule Resolve Failed', outcome.message, outcome.statusCode, outcome.data);
  return withContextExit({
    ...failed,
    ...(raw === undefined ? {} : { rawText: raw }),
    ...DEPRECATION_META,
  }, outcome.exitCode);
};

/** Handles `build-once-gov context handoff`. */
export const handleContextHandoffSubcommand = async (
  event: GovernanceCliEvent,
  rootDir: string,
  loaded: Awaited<ReturnType<GovernanceCliEvent['services']['loadGovernanceConfig']>>,
  dryRun: boolean,
  json: boolean,
): Promise<GovernanceCliResponse> => {
  const settings = loaded.config.aiContext;
  const notesFlag = getOptionalFlag(event.flags, 'notes');
  const notesPath = notesFlag ? path.resolve(rootDir, notesFlag) : undefined;
  if (notesPath && !fs.existsSync(notesPath)) return contextUsageError(`Notes file not found: ${notesFlag}`);

  const nowDate = event.services.now?.();
  const markdown = await buildHandoff({
    rootDir,
    settings,
    sources: loadContextSources(rootDir, settings),
    ...(notesPath === undefined ? {} : { notes: fs.readFileSync(notesPath, 'utf8') }),
    ...(nowDate === undefined ? {} : { now: nowDate }),
    ...(event.services.handoffProbe === undefined ? {} : { probe: event.services.handoffProbe }),
  });
  const written = dryRun ? null : writeHandoff(rootDir, settings, markdown);
  const rawText = json ? undefined : (dryRun ? markdown : `wrote ${settings.handoff.path}`);

  return createGovSuccess(
    'Handoff ledger',
    {
      dryRun,
      written: written ? settings.handoff.path : null,
      markdown,
      ...DEPRECATION_META,
    },
    HTTP_STATUS.OK,
    rawText,
  );
};
