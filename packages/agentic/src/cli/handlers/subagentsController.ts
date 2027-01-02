import path from 'node:path';
import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { createSkillRegistry } from '#agentic/skills/skillRegistry';
import { readRawSubagentsConfig } from '#agentic/subagents/readSubagentConfig';
import { checkSubagents, syncSubagents } from '#agentic/subagents/syncEngine';
import type { SubagentSyncReport } from '#agentic/subagents/types/config';
import { createErr, createOk, getOptionalFlag } from '../contextControllerHelpers.ts';
import { AGENTIC_CLI_FLAGS } from '../constants/cliFlags.ts';
import type { AgenticCliEvent, AgenticCliResponse } from '../types.ts';

const SUBCOMMANDS = ['sync', 'check'] as const;

const formatReport = (report: SubagentSyncReport, compact: boolean): string => {
  if (!report.ok && report.issues.length > 0) {
    return report.issues.map((i) => `FAIL ${i.code}${i.subagentId ? ` (${i.subagentId})` : ''}: ${i.message}`).join(compact ? ' | ' : '\n');
  }
  if (report.targets.length === 0) {
    return 'subagents: 0 configured';
  }
  return report.targets
    .map((t) => `${t.status.toUpperCase()} [${t.harness}] ${t.relativePath}`)
    .join(compact ? ' | ' : '\n');
};

/** Handles `build-once-agentic subagents <sync|check> [--root <dir>] [--config <path>] [--dry-run] [--json] [--compact]`. */
export const handleAgenticSubagents = async (event: AgenticCliEvent): Promise<AgenticCliResponse> => {
  const sub = event.args?.[0];
  if (!sub || !SUBCOMMANDS.some((item) => item === sub)) {
    return createErr('Usage: build-once-agentic subagents <sync|check> [--root <dir>] [--config <path>] [--dry-run] [--strict-skills] [--compact] [--json]', HTTP_STATUS.BAD_REQUEST, 2);
  }

  const rootArg = getOptionalFlag(event.flags, AGENTIC_CLI_FLAGS.ROOT);
  const rootDir = rootArg ? path.resolve(event.cwd, rootArg) : event.cwd;
  const configPath = getOptionalFlag(event.flags, 'config');
  const dryRun = Boolean(event.flags[AGENTIC_CLI_FLAGS.DRY_RUN]);

  const json = Boolean(event.flags[AGENTIC_CLI_FLAGS.JSON]);
  const compact = Boolean(event.flags[AGENTIC_CLI_FLAGS.COMPACT]);
  const strictSkills = Boolean(event.flags['strict-skills']);
  const text = (value: string): string | undefined => (json ? undefined : value);

  try {
    const loaded = await event.services.loadGovernanceConfig(rootDir, configPath);
    const raw = await readRawSubagentsConfig(loaded.sourcePath);
    const knownSkills = strictSkills
      ? new Set(createSkillRegistry({ rootDir }).discover().map((s) => s.name))
      : undefined;

    const report = sub === 'check'
      ? checkSubagents({
        rootDir,
        subagents: raw.subagents,
        ...(raw.delegation ? { delegation: raw.delegation } : {}),
        ...(knownSkills ? { knownSkills } : {}),
      })
      : syncSubagents({
        rootDir,
        subagents: raw.subagents,
        ...(raw.delegation ? { delegation: raw.delegation } : {}),
        ...(knownSkills ? { knownSkills } : {}),
        dryRun,
      });

    const rendered = text(formatReport(report, compact));
    if (!report.ok) {
      const msg = report.issues.length > 0 ? 'Subagent config validation failed' : 'Subagent adapter drift detected';
      const err = createErr(msg, HTTP_STATUS.UNPROCESSABLE_ENTITY, 1, report);
      return rendered === undefined ? err : { ...err, rawText: rendered };
    }

    return createOk(sub === 'check' ? 'Subagent adapters up to date' : 'Subagent adapters synced', report, rendered);
  } catch (err: unknown) {
    return createErr(err instanceof Error ? err.message : String(err), HTTP_STATUS.BAD_REQUEST, 2);
  }
};
