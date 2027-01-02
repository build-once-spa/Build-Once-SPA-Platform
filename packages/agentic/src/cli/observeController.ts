import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { evaluateTelemetryAdvisories } from '#agentic/observability/telemetryAdvisories';
import {
  readSessionTelemetryLedger,
  renderSessionPrSummary,
  resolveTelemetryLedgerPath,
  summarizeSessionTelemetry,
} from '#agentic/observability/telemetryLedger';
import { TelemetryValidationError } from '#agentic/observability/telemetryValidator';
import { handleObserveRecordSubcommand, parseOptionalNonNegNumber } from './helpers/observeRecordAction.ts';
import { AGENTIC_CLI_FLAGS } from './constants/cliFlags.ts';
import { CLI_RESPONSE_TYPES } from './contextControllerHelpers.ts';
import type { AgenticCliEvent, AgenticCliFlags, AgenticCliResponse } from './types.ts';

const SUBCOMMANDS = ['record', 'summary', 'pr-summary'] as const;

const getFlag = (flags: AgenticCliFlags, key: string): string | undefined => {
  const value = flags[key];
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
};

const errRes = (statusCode: number, exitCode: number, type: string, message: string): AgenticCliResponse => {
  return {
    statusCode,
    ok: false,
    exitCode,
    body: { code: statusCode, type, message },
  };
};

/** Handles `build-once-agentic observe <record|summary|pr-summary> [flags]`. */
export const handleAgenticObserve = async (event: AgenticCliEvent): Promise<AgenticCliResponse> => {
  const sub = event.args?.[0];
  if (!sub || !SUBCOMMANDS.some((item) => item === sub)) {
    return errRes(HTTP_STATUS.BAD_REQUEST, 2, CLI_RESPONSE_TYPES.USAGE_ERROR, `Usage: build-once-agentic observe <${SUBCOMMANDS.join('|')}> [flags]`);
  }

  const json = Boolean(event.flags[AGENTIC_CLI_FLAGS.JSON]);
  const ledgerPath = resolveTelemetryLedgerPath(event.cwd, getFlag(event.flags, 'ledger'));

  try {
    if (sub === 'record') {
      return handleObserveRecordSubcommand(event, ledgerPath, json);
    }

    const repoFilter = getFlag(event.flags, 'repo');
    const allRecords = readSessionTelemetryLedger(ledgerPath);
    const records = repoFilter ? allRecords.filter((r) => r.repo === repoFilter) : allRecords;

    if (sub === 'summary') {
      const summary = summarizeSessionTelemetry(records);
      const agyRemainingPct = parseOptionalNonNegNumber(event.flags, 'agy-remaining-pct');
      const advisories = evaluateTelemetryAdvisories(records, {
        ...(agyRemainingPct === undefined ? {} : { agyRemainingPct }),
      });

      const compact = Boolean(event.flags[AGENTIC_CLI_FLAGS.COMPACT]);
      const advLine = advisories.length > 0
        ? ` | ADV[${advisories.length}]: ${advisories.map((a) => `${a.code} (${a.evidence}) -> ${a.recommendation}`).join(' ; ')}`
        : '';

      const baseLine = compact
        ? `OBSERVE sessions=${summary.sessionCount} usd=$${summary.totalEstimatedUsd.toFixed(4)} files=${summary.totalFilesTouched} handbacks=${summary.totalHandbacks}${advLine}`
        : [
          `Sessions: ${summary.sessionCount} · USD: $${summary.totalEstimatedUsd.toFixed(4)} · Files: ${summary.totalFilesTouched} · Handbacks: ${summary.totalHandbacks}`,
          ...advisories.map((a) => `ADVISORY [${a.code}]: ${a.evidence} ${a.recommendation}`),
        ].join('\n');
      const rawText = json ? undefined : baseLine;

      return {
        statusCode: HTTP_STATUS.OK,
        ok: true,
        ...(rawText === undefined ? {} : { rawText }),
        body: {
          code: HTTP_STATUS.OK,
          type: CLI_RESPONSE_TYPES.OK,
          message: 'Telemetry summary',
          data: {
            ledgerPath,
            summary,
            advisories,
          },
        },
      };
    }

    const sessionId = getFlag(event.flags, 'session-id');
    const lastN = parseOptionalNonNegNumber(event.flags, 'last');
    const selected = sessionId ? records.filter((r) => r.sessionId === sessionId) : records.slice(-(lastN ?? 1));
    if (selected.length === 0) {
      return errRes(HTTP_STATUS.NOT_FOUND, 1, 'NO_SESSIONS_FOUND', 'No matching session telemetry records found.');
    }

    const markdown = renderSessionPrSummary(selected);
    return {
      statusCode: HTTP_STATUS.OK,
      ok: true,
      ...(json ? {} : { rawText: markdown }),
      body: {
        code: HTTP_STATUS.OK,
        type: CLI_RESPONSE_TYPES.OK,
        message: 'PR summary rendered',
        data: { markdown, sessions: selected },
      },
    };
  } catch (err: unknown) {
    if (err instanceof TelemetryValidationError) return errRes(HTTP_STATUS.UNPROCESSABLE_ENTITY, 1, err.code, err.message);
    return errRes(HTTP_STATUS.BAD_REQUEST, 2, CLI_RESPONSE_TYPES.USAGE_ERROR, err instanceof Error ? err.message : String(err));
  }
};
