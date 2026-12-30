import fs from 'node:fs';
import path from 'node:path';
import { createGovFailure, createGovSuccess } from '#cli/core/responses.ts';
import type { GovernanceCliResponse } from '#cli/core/types.ts';
import { captureRepoMetrics } from './repoMetricsCapture.ts';
import { diffRepoMetrics } from './repoMetricsDiff.ts';
import { formatCaptureReportMarkdown, formatDiffReportMarkdown } from './repoMetricsFormatter.ts';
import type { RepoMetricsCaptureReport } from './repoMetricsModel.ts';

interface MutableCliState {
  subcommand?: string;
  readonly roots: string[];
  readonly commands: string[];
  readonly distDirs: string[];
  pack: boolean;
  extended: boolean;
  before?: string;
  after?: string;
  jsonOut?: string;
  jsonStdout: boolean;
  mdOut?: string;
}

interface ParsedMetricsCliArgs {
  readonly subcommand?: string;
  readonly roots: readonly string[];
  readonly commands: readonly string[];
  readonly distDirs: readonly string[];
  readonly pack: boolean;
  readonly extended: boolean;
  readonly before?: string;
  readonly after?: string;
  readonly jsonOut?: string;
  readonly jsonStdout: boolean;
  readonly mdOut?: string;
  readonly error?: string;
}

const VALUE_ONLY_FLAGS = new Set(['--root', '--repo', '--cmd', '--dist-dir', '--before', '--after']);

const applyValueFlag = (state: MutableCliState, tok: string, val: string): void => {
  if (tok === '--root' || tok === '--repo') state.roots.push(val);
  else if (tok === '--cmd') state.commands.push(val);
  else if (tok === '--dist-dir') state.distDirs.push(val);
  else if (tok === '--before') state.before = val;
  else if (tok === '--after') state.after = val;
};

/** Parses raw `metrics <capture|diff>` CLI arguments while preserving repeated `--repo` and `--cmd` flags. */
export const parseMetricsCliArgs = (rawArgs: readonly string[]): ParsedMetricsCliArgs => {
  const state: MutableCliState = { roots: [], commands: [], distDirs: [], pack: false, extended: false, jsonStdout: false };

  for (let i = 0; i < rawArgs.length; i += 1) {
    const tok = rawArgs[i] ?? '';
    if (!tok.startsWith('--') && state.subcommand === undefined) { state.subcommand = tok; continue; }
    if (tok === '--pack') { state.pack = true; continue; }
    if (tok === '--extended') { state.extended = true; continue; }

    if (VALUE_ONLY_FLAGS.has(tok)) {
      const val = rawArgs[i + 1];
      if (!val || val.startsWith('--')) return { ...state, error: `Flag ${tok} requires a value.` };
      i += 1;
      applyValueFlag(state, tok, val);
      continue;
    }

    if (tok === '--json' || tok === '--md') {
      const next = rawArgs[i + 1];
      const hasVal = next !== undefined && !next.startsWith('--');
      if (hasVal) i += 1;
      if (tok === '--json') { if (hasVal) state.jsonOut = next; else state.jsonStdout = true; }
      else if (hasVal) state.mdOut = next;
      continue;
    }
    return { ...state, error: `Unknown flag or argument "${tok}".` };
  }

  return state;
};

const writeOutFile = (cwd: string, relOrAbs: string, content: string): void => {
  const full = path.resolve(cwd, relOrAbs);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, 'utf8');
};

const isCaptureReport = (val: unknown): val is RepoMetricsCaptureReport => {
  if (typeof val !== 'object' || val === null || Array.isArray(val)) return false;
  const schemaVersion = Reflect.get(val, 'schemaVersion');
  return (
    (schemaVersion === '1.0' || schemaVersion === '1.1') &&
    typeof Reflect.get(val, 'capturedAt') === 'string' &&
    Array.isArray(Reflect.get(val, 'repos'))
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
  const parsed = parseMetricsCliArgs(rawArgs);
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
    return createGovSuccess('Repository metrics capture complete', report, 200, parsed.jsonStdout ? undefined : md);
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
      return createGovSuccess('Repository metrics diff complete', report, 200, parsed.jsonStdout ? undefined : md);
    } catch (err) {
      return usageError(err instanceof Error ? err.message : String(err));
    }
  }

  return usageError('Usage: metrics <capture|diff> [options]');
};
