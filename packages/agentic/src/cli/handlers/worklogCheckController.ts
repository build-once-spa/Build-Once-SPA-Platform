import fs from 'node:fs';
import path from 'node:path';
import {
  validateVisibleWorkLog,
  type WorkLogValidationMode,
  type WorkLogValidationResult,
} from '#agentic/observability/workLogValidator';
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
  const header = `WORKLOG ${result.ok ? 'PASS' : 'FAIL'} mode=${mode} violations=${result.violations.length}`;
  if (compact) {
    return result.violations.length === 0
      ? header
      : `${header} | ${result.violations.map((v) => `${v.code}${v.line === undefined ? '' : `@L${v.line}`}`).join(',')}`;
  }
  if (result.violations.length === 0) return header;
  return [header, ...result.violations.map((v) => `- ${v.code}${v.line === undefined ? '' : ` (L${v.line})`}: ${v.message}`)].join('\n');
};

const usageErr = (message: string): AgenticCliResponse => ({
  statusCode: 400,
  ok: false,
  exitCode: 2,
  body: { code: 400, type: 'USAGE_ERROR', message },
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

  const json = Boolean(event.flags['json']);
  const compact = Boolean(event.flags['compact']);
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

    const rawText = json ? undefined : formatWorklogText(result, mode, compact);
    return {
      statusCode: result.ok ? 200 : 422,
      ok: result.ok,
      exitCode: result.ok ? 0 : 1,
      ...(rawText === undefined ? {} : { rawText }),
      body: {
        code: result.ok ? 200 : 422,
        type: result.ok ? 'OK' : 'WORKLOG_VIOLATION',
        message: result.ok ? 'Work-log passed' : `Found ${result.violations.length} work-log violation(s)`,
        data: { mode, ...result },
      },
    };
  } catch (err: unknown) {
    return usageErr(err instanceof Error ? err.message : String(err));
  }
};
