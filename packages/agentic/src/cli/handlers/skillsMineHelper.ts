import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { CLI_OUTPUT_FORMAT } from '@build-once-spa/contracts/cli';
import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { formatSkillMiningMarkdown, mineConversationSkills } from '#agentic/skills/miner/skillMiner';
import { AGENTIC_CLI_FLAGS } from '../constants/cliFlags.ts';
import { CLI_RESPONSE_TYPES } from '../contextControllerHelpers.ts';
import type { AgenticCliEvent, AgenticCliFlags, AgenticCliResponse } from '../types.ts';

const getFlag = (flags: AgenticCliFlags, key: string): string | undefined => {
  const value = flags[key];
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
};

const usageErr = (message: string): AgenticCliResponse => {
  return {
    statusCode: HTTP_STATUS.BAD_REQUEST,
    ok: false,
    exitCode: 2,
    body: {
      code: HTTP_STATUS.BAD_REQUEST,
      type: CLI_RESPONSE_TYPES.USAGE_ERROR,
      message,
    },
  };
};

const parseMinOccurrences = (raw?: string): number | undefined => {
  if (raw === undefined) return undefined;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new Error(`Invalid --min-occurrences value "${raw}". Expected a positive integer.`);
  }
  return parsed;
};

/** Handles `build-once-agentic skills mine` over local agy and OpenCode session directories. */
export const handleSkillsMineSubcommand = (event: AgenticCliEvent): AgenticCliResponse => {
  const agyDirArg = getFlag(event.flags, 'agy-dir');
  const openCodeDirArg = getFlag(event.flags, 'opencode-dir');
  const overlayDirArg = getFlag(event.flags, 'overlay-skills-dir');

  const outArg = getFlag(event.flags, 'out');
  const formatArg = getFlag(event.flags, 'format');
  const json = Boolean(event.flags[AGENTIC_CLI_FLAGS.JSON]) || formatArg === CLI_OUTPUT_FORMAT.JSON;
  const compact = Boolean(event.flags[AGENTIC_CLI_FLAGS.COMPACT]);

  if (formatArg !== undefined && formatArg !== CLI_OUTPUT_FORMAT.JSON && formatArg !== CLI_OUTPUT_FORMAT.MARKDOWN) {
    return usageErr(`Invalid --format "${formatArg}". Expected "json" or "markdown".`);
  }

  try {
    const minOccurrences = parseMinOccurrences(getFlag(event.flags, 'min-occurrences'));
    const report = mineConversationSkills({
      ...(agyDirArg === undefined ? {} : { agyDir: path.resolve(event.cwd, agyDirArg) }),
      ...(openCodeDirArg === undefined ? {} : { openCodeDir: path.resolve(event.cwd, openCodeDirArg) }),
      ...(overlayDirArg === undefined ? {} : { overlaySkillsDir: path.resolve(event.cwd, overlayDirArg) }),
      ...(minOccurrences === undefined ? {} : { minOccurrences }),
    });

    const markdown = formatSkillMiningMarkdown(report);
    const compactText = `skills mine: scanned=${report.scannedEntries} skippedProtected=${report.skippedProtectedFiles} candidates=${report.candidates.length}`;
    const outputPayload = formatArg === CLI_OUTPUT_FORMAT.JSON ? `${JSON.stringify(report, null, 2)}\n` : markdown;

    if (outArg !== undefined) {
      const resolvedOut = path.resolve(event.cwd, outArg);
      mkdirSync(path.dirname(resolvedOut), { recursive: true });
      writeFileSync(resolvedOut, outputPayload, 'utf8');
    }

    const rawText = json
      ? (formatArg === CLI_OUTPUT_FORMAT.JSON && !Boolean(event.flags[AGENTIC_CLI_FLAGS.JSON]) ? outputPayload.trimEnd() : undefined)
      : (compact ? compactText : markdown.trimEnd());

    return {
      statusCode: HTTP_STATUS.OK,
      ok: true,
      exitCode: 0,
      ...(rawText === undefined ? {} : { rawText }),
      body: {
        code: HTTP_STATUS.OK,
        type: CLI_RESPONSE_TYPES.OK,
        message: 'Mined conversation skill candidates',
        data: report,
      },
    };
  } catch (err: unknown) {
    return usageErr(err instanceof Error ? err.message : String(err));
  }
};
