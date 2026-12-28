import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { auditAgentTooling, formatAgentToolingReport, parseAgentToolingConfig } from '#agentic/inventory/inventoryReport';
import type { AgentToolingAuditConfig, AgentToolingSeverity } from '#agentic/inventory/types';
import type { AgenticCliEvent, AgenticCliFlags, AgenticCliResponse } from '../types.ts';

const getFlag = (flags: AgenticCliFlags, key: string): string | undefined => {
  const value = flags[key];
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
};

const errRes = (statusCode: number, exitCode: number, type: string, message: string, data?: unknown): AgenticCliResponse => ({
  statusCode,
  ok: false,
  exitCode,
  body: { code: statusCode, type, message, ...(data === undefined ? {} : { data }) },
});

const parseSeverityFlag = (raw?: string): AgentToolingSeverity | undefined => {
  if (raw === undefined) return undefined;
  if (raw === 'off' || raw === 'warn' || raw === 'enforce') return raw;
  throw new Error(`Invalid --severity "${raw}"; expected off, warn, or enforce.`);
};

const isDirectAgentToolingJson = (parsed: unknown): boolean =>
  typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) && (
    Reflect.get(parsed, 'agentTooling') !== undefined ||
    Reflect.get(parsed, 'severity') !== undefined ||
    Reflect.get(parsed, 'canonicalPins') !== undefined ||
    Reflect.get(parsed, 'installTargets') !== undefined ||
    Reflect.get(parsed, 'exemptions') !== undefined ||
    Reflect.get(parsed, 'skillsDirs') !== undefined
  );

const loadConfigForCli = async (
  event: AgenticCliEvent,
  rootDir: string,
  configArg?: string,
): Promise<AgentToolingAuditConfig> => {
  if (configArg) {
    const absConfig = resolve(event.cwd, configArg);
    const altConfig = resolve(rootDir, configArg);
    const targetConfig = existsSync(absConfig) ? absConfig : altConfig;

    if (!existsSync(targetConfig)) throw new Error(`Config file not found: ${configArg}`);

    if (targetConfig.endsWith('.json')) {
      const parsed: unknown = JSON.parse(readFileSync(targetConfig, 'utf8'));
      if (isDirectAgentToolingJson(parsed)) return parseAgentToolingConfig(parsed);
    }

    const loaded = await event.services.loadGovernanceConfig(rootDir, targetConfig);
    const rfcRef = loaded.config.rfcScore.rfcRef;
    return rfcRef ? { canonicalPins: { 'rfc-001': rfcRef, manifest: rfcRef } } : {};
  }

  try {
    const loaded = await event.services.loadGovernanceConfig(rootDir);
    const rfcRef = loaded.config.rfcScore.rfcRef;
    return rfcRef ? { canonicalPins: { 'rfc-001': rfcRef, manifest: rfcRef } } : {};
  } catch {
    return {};
  }
};

/** Handles `build-once-agentic audit-agent-tooling [--root <dir>] [--config <path>] [--format json|markdown] [--compact] [--dry-run]`. */
export const handleAgenticAuditTooling = async (event: AgenticCliEvent): Promise<AgenticCliResponse> => {
  const rootArg = getFlag(event.flags, 'root');
  const rootDir = rootArg ? resolve(event.cwd, rootArg) : event.cwd;
  const formatArg = getFlag(event.flags, 'format');
  const jsonFlag = Boolean(event.flags['json']);

  if (formatArg !== undefined && formatArg !== 'json' && formatArg !== 'markdown') {
    return errRes(400, 2, 'USAGE_ERROR', `Invalid --format "${formatArg}"; expected json or markdown.`);
  }

  const format: 'json' | 'markdown' = jsonFlag || formatArg === 'json' ? 'json' : 'markdown';
  const compact = Boolean(event.flags['compact']);
  const dryRun = event.flags['dry-run'] === undefined ? true : Boolean(event.flags['dry-run']);

  try {
    const baseConfig = await loadConfigForCli(event, rootDir, getFlag(event.flags, 'config'));
    const severityOverride = parseSeverityFlag(getFlag(event.flags, 'severity'));
    const config: AgentToolingAuditConfig = {
      ...baseConfig,
      ...(severityOverride === undefined ? {} : { severity: severityOverride }),
    };

    const report = auditAgentTooling({
      rootDir,
      config,
      dryRun,
      ...(event.services.now === undefined ? {} : { now: event.services.now }),
    });

    const formatted = formatAgentToolingReport(report, format, compact);
    const rawText = jsonFlag && formatArg === undefined ? undefined : formatted;

    if (!report.ok) {
      return {
        statusCode: 422,
        ok: false,
        exitCode: 1,
        ...(rawText === undefined ? {} : { rawText }),
        body: {
          code: 422,
          type: 'AGENT_TOOLING_DRIFT',
          message: `Agent tooling audit found ${report.findings.length} issue(s).`,
          data: report,
        },
      };
    }

    return {
      statusCode: 200,
      ok: true,
      exitCode: 0,
      ...(rawText === undefined ? {} : { rawText }),
      body: { code: 200, type: 'OK', message: 'Agent tooling audit passed.', data: report },
    };
  } catch (err: unknown) {
    return errRes(400, 2, 'USAGE_ERROR', err instanceof Error ? err.message : String(err));
  }
};
