import type { SkillExposeReport } from '#agentic/skills/types';
import type { AgenticCliFlags, AgenticCliResponse } from '#agentic/cli/types';

/** Reads a trimmed non-empty string flag if present. */
export const getSkillFlag = (flags: AgenticCliFlags, key: string): string | undefined => {
  const value = flags[key];
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
};

/** Parses a comma-separated list of skill names or paths. */
export const parseSkillsCsv = (raw?: string): readonly string[] | undefined => {
  if (raw === undefined) return undefined;

  const items = raw.split(',').map((s) => s.trim()).filter(Boolean);
  return items.length > 0 ? items : undefined;
};

/** Formats a `SkillExposeReport` into compact or multiline CLI text. */
export const formatExposeReport = (r: SkillExposeReport, compact: boolean): string =>
  r.targets
    .map(
      (t) =>
        `${t.harness} (${t.scope}/${t.mode}): ok=${t.ok} exposed=${t.exposed.length} upToDate=${t.upToDate.length} drifted=${t.drifted.length} pruned=${t.pruned.length} skipped=${t.skipped.length}`,
    )
    .join(compact ? ' | ' : '\n');

/** Builds a standardized `AgenticCliResponse` for skills subcommands. */
export const buildSkillsReply = (
  json: boolean,
  ok: boolean,
  code: number,
  exitCode: number,
  type: string,
  message: string,
  data: unknown,
  text?: string,
): AgenticCliResponse => ({
  statusCode: code,
  ok,
  exitCode,
  ...(json || text === undefined ? {} : { rawText: text }),
  body: {
    code,
    type,
    message,
    data,
  },
});
