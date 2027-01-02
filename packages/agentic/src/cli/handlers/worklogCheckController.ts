import fs from 'node:fs';
import path from 'node:path';
import { CHECK_STATUS } from '@build-once-spa/contracts/governance';
import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import {
  validateVisibleWorkLog,
  type WorkLogValidationMode,
  type WorkLogValidationResult,
} from '#agentic/observability/workLogValidator';
import { AGENTIC_CLI_FLAGS } from '../constants/cliFlags.ts';
import { CLI_RESPONSE_TYPES } from '../contextControllerHelpers.ts';
import type { AgenticCliEvent, AgenticCliFlags, AgenticCliResponse } from '../types.ts';

const getFlag = (flags: AgenticCliFlags, key: string): string | undefined => {
  const value = flags[key];
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
};

const extractRecordText = (map: ReadonlyMap<string, unknown>): string | undefined => {
  for (const key of ['outputMarkdown', 'markdown', 'content', 'text', 'message'] as const) {
    const val = map.get(key);
    if (typeof val === 'string' && val.trim().length > 0) return val;
  }
  return undefined;
};

const extractMarkdownFromJsonl = (rawJsonl: string): string => {
  const chunks: string[] = [];

  for (const [idx, rawLine] of rawJsonl.split(/\r?\n/).entries()) {
    const trimmed = rawLine.trim();
    if (trimmed.length === 0) continue;

    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch (err: unknown) {
      throw new Error(`Invalid JSON in transcript at line ${idx + 1}: ${err instanceof Error ? err.message : String(err)}`);
    }

    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      throw new Error(`Transcript entry at line ${idx + 1} must be a JSON object.`);
    }

    const map = new Map<string, unknown>(Object.entries(parsed));
    const role = map.get('role');
    if (typeof role === 'string' && role !== 'assistant') continue;

    const text = extractRecordText(map);
    if (text !== undefined) chunks.push(text);
  }

  return chunks.join('\n\n');
};

const formatWorklogText = (result: WorkLogValidationResult, mode: WorkLogValidationMode, compact: boolean): string => {
  const header = `WORKLOG ${result.ok ? CHECK_STATUS.PASS : CHECK_STATUS.FAIL} mode=${mode} violations=${result.violations.length}`;
  if (compact) {
    return result.violations.length === 0
      ? header
      : `${header} | ${result.violations.map((v) => `${v.code}${v.line === undefined ? '' : `@L${v.line}`}`).join(',')}`;
  }
  if (result.violations.length === 0) return header;
  return [header, ...result.violations.map((v) => `- ${v.code}${v.line === undefined ? '' : ` (L${v.line})`}: ${v.message}`)].join('\n');
};

const usageErr = (message: string): AgenticCliResponse => ({
  statusCode: HTTP_STATUS.BAD_REQUEST,
  ok: false,
  exitCode: 2,
  body: { code: HTTP_STATUS.BAD_REQUEST, type: CLI_RESPONSE_TYPES.USAGE_ERROR, message },
});

/** Handles `build-once-agentic worklog-check [--file <path> | --text <md>] [--mode strict|adaptive] [flags]`. */
export const handleAgenticWorklogCheck = async (event: AgenticCliEvent): Promise<AgenticCliResponse> => {
  const fileFlag = getFlag(event.flags, 'file') ?? getFlag(event.flags, 'input') ?? event.args?.[0];
  const textFlag = getFlag(event.flags, 'text');
  if (!fileFlag && textFlag === undefined) {
    return usageErr('Usage: build-once-agentic worklog-check --file <path> [--mode strict|adaptive] [--require-checkpoint] [--require-prelude] [--expected-pr <csv>] [--compact] [--json]');
  }

  const modeRaw = getFlag(event.flags, 'mode') ?? 'strict';
  if (modeRaw !== 'strict' && modeRaw !== 'adaptive') {
    return usageErr(`Invalid --mode "${modeRaw}". Expected "strict" or "adaptive".`);
  }
  const mode: WorkLogValidationMode = modeRaw;

  const json = Boolean(event.flags[AGENTIC_CLI_FLAGS.JSON]);
  const compact = Boolean(event.flags[AGENTIC_CLI_FLAGS.COMPACT]);
  const expectedPrRaw = getFlag(event.flags, 'expected-pr');
  const expectedPrUrls = expectedPrRaw ? expectedPrRaw.split(',').map((s) => s.trim()).filter(Boolean) : undefined;

  try {
    let markdown = textFlag ?? '';
    if (fileFlag) {
      const targetPath = path.resolve(event.cwd, fileFlag);
      if (!fs.existsSync(targetPath)) return usageErr(`Work-log input file not found: ${targetPath}`);
      const raw = fs.readFileSync(targetPath, 'utf8');
      markdown = Boolean(event.flags['jsonl']) || targetPath.endsWith('.jsonl') ? extractMarkdownFromJsonl(raw) : raw;
    }

    const result = validateVisibleWorkLog(markdown, {
      mode,
      requireCheckpoint: Boolean(event.flags['require-checkpoint']),
      requireRunningPrelude: Boolean(event.flags['require-prelude']),
      ...(expectedPrUrls === undefined ? {} : { expectedPrUrls }),
    });

    const statusCode = result.ok ? HTTP_STATUS.OK : HTTP_STATUS.UNPROCESSABLE_ENTITY;
    const rawText = json ? undefined : formatWorklogText(result, mode, compact);
    return {
      statusCode,
      ok: result.ok,
      exitCode: result.ok ? 0 : 1,
      ...(rawText === undefined ? {} : { rawText }),
      body: {
        code: statusCode,
        type: result.ok ? CLI_RESPONSE_TYPES.OK : 'WORKLOG_VIOLATION',
        message: result.ok ? 'Work-log passed' : `Found ${result.violations.length} work-log violation(s)`,
        data: { mode, ...result },
      },
    };
  } catch (err: unknown) {
    return usageErr(err instanceof Error ? err.message : String(err));
  }
};
