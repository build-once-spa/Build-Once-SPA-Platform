import fs from 'node:fs';
import path from 'node:path';
import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { createGovFailure, createGovSuccess } from '#cli/core/responses.ts';
import type { GovernanceCliResponse } from '#cli/core/types.ts';
import { captureRepoMetrics } from './repoMetricsCapture.ts';
import { parseMetricsCliArgs, type ParsedMetricsCliArgs } from './repoMetricsCliArgs.ts';
import { diffRepoMetrics } from './repoMetricsDiff.ts';
import { formatCaptureReportMarkdown, formatDiffReportMarkdown } from './repoMetricsFormatter.ts';
import type { RepoMetricsCaptureReport } from './repoMetricsModel.ts';

export { parseMetricsCliArgs } from './repoMetricsCliArgs.ts';

const writeOutFile = (cwd: string, relOrAbs: string, content: string): void => {
  const full = path.resolve(cwd, relOrAbs);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, 'utf8');
};

const isCaptureReport = (val: unknown): val is RepoMetricsCaptureReport => {
  if (typeof val !== 'object' || val === null || Array.isArray(val)) return false;
  const fields = new Map(Object.entries(val));
  const schemaVersion = fields.get('schemaVersion');
  return (
    (schemaVersion === '1.0' || schemaVersion === '1.1') &&
    typeof fields.get('capturedAt') === 'string' &&
    Array.isArray(fields.get('repos'))
  );
};

const readCaptureJson = (cwd: string, fileArg: string): RepoMetricsCaptureReport => {
  const full = path.resolve(cwd, fileArg);
  if (!fs.existsSync(full)) throw new Error(`Metrics snapshot file not found: ${fileArg}`);
  const parsed: unknown = JSON.parse(fs.readFileSync(full, 'utf8'));
  if (!isCaptureReport(parsed)) {
    throw new Error(`Invalid metrics capture JSON at ${fileArg}`);
  }
  return parsed;
};

const usageError = (msg: string): GovernanceCliResponse => ({
  ...createGovFailure('Usage Error', msg, 400),
  exitCode: 2,
});

/** Executes `metrics <capture|diff>` for both `build-once-gov` and `build-once-agentic`. */
export const executeMetricsCli = async (
  rawArgs: readonly string[],
  cwd: string,
): Promise<GovernanceCliResponse> => {
  const parsed: ParsedMetricsCliArgs = parseMetricsCliArgs(rawArgs);
  if (parsed.error) return usageError(parsed.error);

  if (parsed.subcommand === 'capture') {
    const roots = (parsed.roots.length > 0 ? parsed.roots : ['.']).map((r) => path.resolve(cwd, r));
    const report = await captureRepoMetrics({
      roots,
      commands: parsed.commands,
      distDirs: parsed.distDirs,
      pack: parsed.pack,
      extended: parsed.extended,
      captureCommand: `metrics ${rawArgs.join(' ')}`.trim(),
    });

    const md = formatCaptureReportMarkdown(report);
    if (parsed.jsonOut) writeOutFile(cwd, parsed.jsonOut, `${JSON.stringify(report, null, 2)}\n`);
    if (parsed.mdOut) writeOutFile(cwd, parsed.mdOut, `${md}\n`);
    return createGovSuccess('Repository metrics capture complete', report, HTTP_STATUS.OK, parsed.jsonStdout ? undefined : md);
  }

  if (parsed.subcommand === 'diff') {
    if (!parsed.before || !parsed.after) {
      return usageError('Usage: metrics diff --before <before.json> --after <after.json> [--json <out.json>] [--md <out.md>]');
    }
    try {
      const report = diffRepoMetrics(readCaptureJson(cwd, parsed.before), readCaptureJson(cwd, parsed.after));
      const md = formatDiffReportMarkdown(report);
      if (parsed.jsonOut) writeOutFile(cwd, parsed.jsonOut, `${JSON.stringify(report, null, 2)}\n`);
      if (parsed.mdOut) writeOutFile(cwd, parsed.mdOut, `${md}\n`);
      return createGovSuccess('Repository metrics diff complete', report, HTTP_STATUS.OK, parsed.jsonStdout ? undefined : md);
    } catch (err) {
      return usageError(err instanceof Error ? err.message : String(err));
    }
  }

  return usageError('Usage: metrics <capture|diff> [options]');
};
