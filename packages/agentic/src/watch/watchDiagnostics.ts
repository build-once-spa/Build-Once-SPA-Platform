import type { GhCommandRunner, PrCheckSnapshot } from './types.ts';

const METADATA_HINT_PATTERN = /(?:missing|required|checklist|section|ticket|changeset|label|title|linked issue)/i;
const ANSI_PATTERN = /\u001b\[[0-9;]*m/g;

/** Strips ANSI codes, normalizes whitespace, and truncates failed logs to a compact tail. */
export const compactFailedLog = (raw: string, maxLines = 30, maxLineLength = 200): string => {
  const lines = raw
    .replace(ANSI_PATTERN, '')
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/\s+/g, ' '))
    .filter((line) => line.length > 0);
  return lines
    .slice(-Math.max(1, maxLines))
    .map((line) => (line.length > maxLineLength ? `${line.slice(0, maxLineLength - 1)}…` : line))
    .join('\n');
};

const extractRunIds = (checks: readonly PrCheckSnapshot[]): readonly string[] => {
  const ids: string[] = [];
  for (const check of checks) {
    const match = check.link?.match(/\/actions\/runs\/(\d+)/);
    if (match?.[1] && !ids.includes(match[1])) ids.push(match[1]);
  }
  return ids;
};

export const parseChecks = (stdout: string): readonly PrCheckSnapshot[] => {
  const trimmed = stdout.trim();
  if (!trimmed.startsWith('[')) return [];
  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is PrCheckSnapshot => {
      if (!item || typeof item !== 'object') return false;
      return (
        'name' in item && typeof item.name === 'string' &&
        'bucket' in item && typeof item.bucket === 'string' &&
        (!('link' in item) || item.link === undefined || typeof item.link === 'string') &&
        (!('workflow' in item) || item.workflow === undefined || typeof item.workflow === 'string')
      );
    });
  } catch {
    return [];
  }
};

export const extractMetadataHints = (raw: string): string => {
  const lines = raw
    .replace(ANSI_PATTERN, '')
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/\s+/g, ' '))
    .filter((line) => line.length > 0 && METADATA_HINT_PATTERN.test(line));
  return lines
    .slice(-8)
    .map((line) => (line.length > 200 ? `${line.slice(0, 199)}…` : line))
    .join('\n');
};

export const collectFailedLogs = async (
  runner: GhCommandRunner,
  failedChecks: readonly PrCheckSnapshot[],
  watchStdout: string,
  watchStderr: string,
): Promise<string> => {
  const chunks: string[] = [];
  for (const runId of extractRunIds(failedChecks).slice(0, 2)) {
    const logRes = await runner(['run', 'view', runId, '--log-failed']);
    if (logRes.stdout.trim()) chunks.push(logRes.stdout);
    if (logRes.stderr.trim()) chunks.push(logRes.stderr);
  }
  if (chunks.length > 0) return chunks.join('\n');
  return `${watchStdout}\n${watchStderr}`;
};
