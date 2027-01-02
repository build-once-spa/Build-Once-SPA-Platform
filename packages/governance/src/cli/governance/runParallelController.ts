import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import path from 'node:path';
import { formatParallelReport } from '#parallel/parallelFormatter.ts';
import { runParallelTasks } from '#parallel/parallelRunner.ts';
import { createGovFailure, createGovSuccess } from '../core/responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from '../core/types.ts';

interface MutableParseState {
  readonly targets: string[];
  cwd: string;
  concurrency?: number;
  failFast: boolean;
  stream: boolean;
  verbose: boolean;
  compact: boolean;
  json: boolean;
  afterTerminator: boolean;
}

const VALUE_FLAGS = new Set(['--cwd', '--root', '--concurrency', '--tasks']);

const applyValueFlag = (flag: string, val: string, baseCwd: string, state: MutableParseState): string | null => {
  if (flag === '--cwd' || flag === '--root') {
    state.cwd = path.resolve(baseCwd, val);
    return null;
  }

  if (flag === '--tasks') {
    state.targets.push(...val.split(',').map((s) => s.trim()).filter(Boolean));
    return null;
  }

  const n = Number(val);
  if (!Number.isInteger(n) || n < 1) return '--concurrency must be a positive integer.';

  state.concurrency = n;
  return null;
};

const applyBooleanFlag = (flag: string, state: MutableParseState): string | null => {
  if (flag === '--fail-fast') state.failFast = true;
  else if (flag === '--settle') state.failFast = false;
  else if (flag === '--stream') state.stream = true;
  else if (flag === '--verbose') state.verbose = true;
  else if (flag === '--compact') state.compact = true;
  else if (flag === '--json') state.json = true;
  else return `Unknown flag "${flag}" for run-parallel.`;

  return null;
};

const parseParallelArgs = (argv: readonly string[], baseCwd: string): MutableParseState & { readonly error?: string } => {
  const state: MutableParseState = {
    targets: [],
    cwd: baseCwd,
    failFast: false,
    stream: false,
    verbose: false,
    compact: false,
    json: false,
    afterTerminator: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i] ?? '';
    if (!state.afterTerminator && token === '--') {
      state.afterTerminator = true;
      continue;
    }

    if (!state.afterTerminator && token.startsWith('--')) {
      if (VALUE_FLAGS.has(token)) {
        const val = argv[i + 1];
        if (!val || val.startsWith('--')) return { ...state, error: `Flag ${token} requires a value.` };

        i += 1;
        const err = applyValueFlag(token, val, baseCwd, state);
        if (err) return { ...state, error: err };
        continue;
      }

      const boolErr = applyBooleanFlag(token, state);
      if (boolErr) return { ...state, error: boolErr };
      continue;
    }

    state.targets.push(token);
  }

  return state;
};

/** Handles `build-once-gov run-parallel <targets...>` with bounded cross-platform concurrency. */
export const handleRunParallel = async (event: GovernanceCliEvent): Promise<GovernanceCliResponse> => {
  const parsed = parseParallelArgs(event.rawArgs ?? event.args ?? [], event.cwd);
  if (parsed.error) return { ...createGovFailure('Usage Error', parsed.error, HTTP_STATUS.BAD_REQUEST), exitCode: 2 };

  const executor = event.services.runParallelTasks ?? runParallelTasks;
  const outcome = await executor(parsed.targets, {
    cwd: parsed.cwd,
    ...(parsed.concurrency === undefined ? {} : { concurrency: parsed.concurrency }),
    failFast: parsed.failFast,
    stream: parsed.stream,
    verbose: parsed.verbose,
  });

  if (outcome.errors && outcome.errors.length > 0) {
    return { ...createGovFailure('Usage Error', outcome.errors.join(' '), HTTP_STATUS.BAD_REQUEST, { errors: outcome.errors }), exitCode: 2 };
  }

  const report = outcome.report;
  if (!report) return { ...createGovFailure('Execution Error', 'Parallel runner produced no report.', HTTP_STATUS.INTERNAL_SERVER_ERROR), exitCode: 1 };

  const rawText = parsed.json ? undefined : formatParallelReport(report, { compact: parsed.compact, verbose: parsed.verbose });
  if (report.ok) return createGovSuccess('All parallel tasks passed.', report, HTTP_STATUS.OK, rawText);

  return {
    ...createGovFailure('Parallel Tasks Failed', `${report.failed} failed, ${report.cancelled} cancelled.`, HTTP_STATUS.UNPROCESSABLE_ENTITY, report, rawText),
    exitCode: 1,
  };
};
