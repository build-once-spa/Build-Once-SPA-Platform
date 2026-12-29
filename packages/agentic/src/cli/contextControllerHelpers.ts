import {
  buildContextReport,
  loadContextSources,
  renderContextBody,
  renderForKind,
  resolveRfcPin,
} from '@build-once-spa/governance/context';
import type { ContextReport } from '../context/types.ts';
import type { AgenticCliEvent, AgenticCliFlags, AgenticCliResponse } from './types.ts';

/** Reads an optional non-empty string flag value from parsed CLI flags. */
export const getOptionalFlag = (flags: AgenticCliFlags, key: string): string | undefined => {
  const value = flags[key];
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
};

/** Creates a structured `200 OK` CLI response with optional raw text output. */
export const createOk = <T>(message: string, data: T, rawText?: string): AgenticCliResponse<T> => {
  return {
    statusCode: 200,
    ok: true,
    ...(rawText === undefined ? {} : { rawText }),
    body: { code: 200, type: 'OK', message, data },
  };
};

/** Creates a structured CLI error response with HTTP-style status and process exit code. */
export const createErr = (message: string, statusCode: number, exitCode: number, data?: unknown): AgenticCliResponse => {
  return {
    statusCode,
    ok: false,
    exitCode,
    body: { code: statusCode, type: statusCode === 400 ? 'USAGE_ERROR' : 'FINDINGS', message, ...(data === undefined ? {} : { data }) },
  };
};

/** Builds the context size/budget report for `context check --report` / profile evaluation. */
export const buildContextReportForCli = async (
  event: AgenticCliEvent,
  rootDir: string,
  loaded: Awaited<ReturnType<AgenticCliEvent['services']['loadGovernanceConfig']>>,
): Promise<ContextReport | null> => {
  const settings = loaded.config.aiContext;
  const sources = loadContextSources(rootDir, settings);
  if (!sources) return null;

  const pin = await resolveRfcPin(rootDir, settings, loaded.config.rfcScore.rfcRef, event.services.contextManifestLoader);
  const l0 = Buffer.byteLength(renderForKind('agents-md', renderContextBody(sources, pin, settings.rules)), 'utf8');

  return buildContextReport(rootDir, settings, sources, l0);
};

/** Formats context findings compactly for default (non-JSON) CLI output. */
export const formatContextFindings = (findings: readonly { severity: string; code: string; path: string; message: string }[]): string => {
  if (findings.length === 0) return 'context check: 0 findings, 0 drift.';

  return findings.map((f) => `${f.severity.toUpperCase()} ${f.code} ${f.path}: ${f.message}`).join('\n');
};
