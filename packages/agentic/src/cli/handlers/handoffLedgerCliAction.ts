import { CHECK_STATUS } from '@build-once-spa/contracts/governance';
import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { checkHandoffLedger, DEFAULT_MAX_LAG_MINUTES } from '#agentic/handoff/handoffLedgerCheck';
import { runHandoffCheckpoint } from '#agentic/handoff/handoffCheckpoint';
import type { HandoffCheckReport } from '#agentic/handoff/types/ledger';
import { AGENTIC_CLI_FLAGS } from '../constants/cliFlags.ts';
import { CLI_RESPONSE_TYPES } from '../contextControllerHelpers.ts';
import type { AgenticCliEvent, AgenticCliFlags, AgenticCliResponse } from '../types.ts';

const getFlag = (flags: AgenticCliFlags, key: string): string | undefined => {
  const value = flags[key];
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
};

const parseCsvFlag = (flags: AgenticCliFlags, ...keys: string[]): readonly string[] | undefined => {
  for (const key of keys) {
    const raw = getFlag(flags, key);
    if (raw !== undefined) {
      const items = raw.split(',').map((item) => item.trim()).filter(Boolean);
      return items.length > 0 ? items : undefined;
    }
  }
  return undefined;
};

const usageErr = (message: string): AgenticCliResponse => ({
  statusCode: HTTP_STATUS.BAD_REQUEST,
  ok: false,
  exitCode: 2,
  body: { code: HTTP_STATUS.BAD_REQUEST, type: CLI_RESPONSE_TYPES.USAGE_ERROR, message },
});

const formatCheckText = (report: HandoffCheckReport, compact: boolean): string => {
  const lagText = report.lagMinutes === null ? 'n/a' : `${report.lagMinutes}m`;
  const header = `HANDOFF CHECK ${report.ok ? CHECK_STATUS.PASS : CHECK_STATUS.FAIL} exit=${report.exitCode} lag=${lagText} max=${report.maxLagMinutes}m worktrees=${report.worktrees.length} unrecorded=${report.unrecordedWorktrees.length} findings=${report.findings.length}`;
  if (compact || report.findings.length === 0) return header;

  const lines = report.findings.map((f) => `- ${f.severity.toUpperCase()} ${f.code}: ${f.message}`);
  return [header, ...lines].join('\n');
};

/** Handles `build-once-agentic handoff check [flags]`. */
export const handleHandoffCheckAction = (event: AgenticCliEvent): AgenticCliResponse => {
  const rootDir = getFlag(event.flags, AGENTIC_CLI_FLAGS.ROOT) ?? event.cwd;
  const handoffPath = getFlag(event.flags, 'file') ?? getFlag(event.flags, 'handoff');
  const repos = parseCsvFlag(event.flags, 'repos', 'repo');
  const strict = Boolean(event.flags['strict']);
  const json = Boolean(event.flags[AGENTIC_CLI_FLAGS.JSON]);
  const compact = Boolean(event.flags[AGENTIC_CLI_FLAGS.COMPACT]);

  const maxLagRaw = getFlag(event.flags, 'max-lag-minutes');
  let maxLagMinutes = DEFAULT_MAX_LAG_MINUTES;
  if (maxLagRaw !== undefined) {
    const parsed = Number(maxLagRaw);
    if (!Number.isFinite(parsed) || parsed < 0) {
      return usageErr(`Invalid --max-lag-minutes "${maxLagRaw}" (expected non-negative finite number).`);
    }
    maxLagMinutes = parsed;
  }

  const now = event.services.now?.();
  const report = checkHandoffLedger({
    rootDir,
    ...(handoffPath === undefined ? {} : { handoffPath }),
    ...(repos === undefined ? {} : { repos }),
    maxLagMinutes,
    strict,
    ...(now === undefined ? {} : { now }),
  });

  const rawText = json ? undefined : formatCheckText(report, compact);
  if (!report.ok) {
    return {
      statusCode: HTTP_STATUS.UNPROCESSABLE_ENTITY,
      ok: false,
      exitCode: 1,
      ...(rawText === undefined ? {} : { rawText }),
      body: {
        code: HTTP_STATUS.UNPROCESSABLE_ENTITY,
        type: 'HANDOFF_LEDGER_STALE_OR_INVALID',
        message: `Handoff ledger check failed with ${report.findings.length} finding(s).`,
        data: report,
      },
    };
  }

  return {
    statusCode: HTTP_STATUS.OK,
    ok: true,
    exitCode: 0,
    ...(rawText === undefined ? {} : { rawText }),
    body: {
      code: HTTP_STATUS.OK,
      type: CLI_RESPONSE_TYPES.OK,
      message: 'Handoff ledger check passed.',
      data: report,
    },
  };
};

/** Handles `build-once-agentic handoff checkpoint [flags]`. */
export const handleHandoffCheckpointAction = (event: AgenticCliEvent): AgenticCliResponse => {
  const rootDir = getFlag(event.flags, AGENTIC_CLI_FLAGS.ROOT) ?? event.cwd;
  const handoffPath = getFlag(event.flags, 'file') ?? getFlag(event.flags, 'handoff');
  const repos = parseCsvFlag(event.flags, 'repos', 'repo');
  const prs = parseCsvFlag(event.flags, 'prs', 'pr');
  const summary = getFlag(event.flags, 'summary');

  const dryRun = Boolean(event.flags[AGENTIC_CLI_FLAGS.DRY_RUN]);
  const noPdf = Boolean(event.flags['no-pdf']);
  const json = Boolean(event.flags[AGENTIC_CLI_FLAGS.JSON]);
  const compact = Boolean(event.flags[AGENTIC_CLI_FLAGS.COMPACT]);
  const mdToPdfScript = getFlag(event.flags, 'pdf-script');
  const now = event.services.now?.();

  const result = runHandoffCheckpoint({
    rootDir,
    ...(handoffPath === undefined ? {} : { handoffPath }),
    ...(repos === undefined ? {} : { repos }),
    ...(prs === undefined ? {} : { prs }),
    ...(summary === undefined ? {} : { summary }),
    ...(mdToPdfScript === undefined ? {} : { mdToPdfScript }),
    dryRun,
    noPdf,
    ...(now === undefined ? {} : { now }),
  });

  const compactLine = `HANDOFF CHECKPOINT ${result.ok ? 'OK' : CHECK_STATUS.FAIL} updated=${result.updatedAt} worktrees=${result.worktreeCount} prs=${result.prCount} pdf=${result.pdfGenerated ? 'yes' : 'no'}${dryRun ? ' dry-run' : ''}`;
  const rawText = json ? undefined : (compact ? compactLine : `${compactLine}\n- Ledger: ${result.handoffPath}\n- PDF: ${result.pdfPath}`);

  if (!result.ok) {
    return {
      statusCode: HTTP_STATUS.UNPROCESSABLE_ENTITY,
      ok: false,
      exitCode: 1,
      ...(rawText === undefined ? {} : { rawText }),
      body: {
        code: HTTP_STATUS.UNPROCESSABLE_ENTITY,
        type: 'HANDOFF_CHECKPOINT_FAILED',
        message: result.error ?? 'Handoff checkpoint failed.',
        data: result,
      },
    };
  }

  return {
    statusCode: HTTP_STATUS.OK,
    ok: true,
    exitCode: 0,
    ...(rawText === undefined ? {} : { rawText }),
    body: {
      code: HTTP_STATUS.OK,
      type: CLI_RESPONSE_TYPES.OK,
      message: 'Handoff checkpoint updated.',
      data: result,
    },
  };
};
