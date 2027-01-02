import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { evaluateHarnessLoadMatrix } from '#agentic/evals/harnessLoadMatrix';
import { evaluateTranscriptJsonl } from '#agentic/evals/transcriptEval';
import type {
  ComplianceEvalResult,
  ComplianceEvalSummary,
  HarnessLoadMatrixReport,
} from '#agentic/evals/types';
import { formatEvalText, loadRegisteredRuleIds, parseEvalCliFlags } from '../helpers/evalHelpers.ts';
import {
  CLI_FILTER_SCOPES,
  CLI_RESPONSE_TYPES,
  createCliError,
  createCliOk,
  createCliUsageError,
} from '../contextControllerHelpers.ts';
import type { AgenticCliEvent, AgenticCliResponse } from '../types.ts';

const EVAL_SUBCOMMANDS = Object.freeze({
  LOAD_MATRIX: 'load-matrix',
  COMPLIANCE: 'compliance',
  ALL: CLI_FILTER_SCOPES.ALL,
} as const);

type EvalSubcommand = (typeof EVAL_SUBCOMMANDS)[keyof typeof EVAL_SUBCOMMANDS];

const isEvalSubcommand = (value: unknown): value is EvalSubcommand => {
  return typeof value === 'string' && Object.values(EVAL_SUBCOMMANDS).some((sub) => sub === value);
};

/** Handles `build-once-agentic eval [load-matrix|compliance|all] [flags]`. */
export const handleAgenticEval = async (event: AgenticCliEvent): Promise<AgenticCliResponse> => {
  const rawSub = event.args?.[0];
  if (rawSub !== undefined && !isEvalSubcommand(rawSub)) {
    return createCliUsageError('Usage: build-once-agentic eval [load-matrix|compliance|all] [--home <dir>] [--workspace <dir>] [--transcript <file>] [--compact] [--json]');
  }

  try {
    const parsed = parseEvalCliFlags(event.flags);
    const mode = rawSub ?? (parsed.transcriptFlag ? EVAL_SUBCOMMANDS.COMPLIANCE : EVAL_SUBCOMMANDS.LOAD_MATRIX);
    const runLoadMatrix = mode === EVAL_SUBCOMMANDS.LOAD_MATRIX || mode === EVAL_SUBCOMMANDS.ALL;
    const runCompliance = mode === EVAL_SUBCOMMANDS.COMPLIANCE || mode === EVAL_SUBCOMMANDS.ALL;

    if (runCompliance && !parsed.transcriptFlag) {
      return createCliUsageError('Missing --transcript <file> for compliance evaluation.');
    }

    let loadMatrix: HarnessLoadMatrixReport | undefined;
    if (runLoadMatrix) {
      loadMatrix = evaluateHarnessLoadMatrix({
        homeDir: parsed.homeFlag ? path.resolve(event.cwd, parsed.homeFlag) : os.homedir(),
        workspaceDir: parsed.workspaceFlag ? path.resolve(event.cwd, parsed.workspaceFlag) : event.cwd,
        ...(parsed.globalBudgetBytes === undefined ? {} : { globalBudgetBytes: parsed.globalBudgetBytes }),
        ...(parsed.workspaceBudgetBytes === undefined ? {} : { workspaceBudgetBytes: parsed.workspaceBudgetBytes }),
        ...(parsed.requireCueIndex ? { requireCueIndex: true } : {}),
        ...(parsed.requireDedupeInheritedCore ? { requireDedupeInheritedCore: true } : {}),
      });
    }

    let compliance: { readonly results: readonly ComplianceEvalResult[]; readonly summary: ComplianceEvalSummary } | undefined;
    if (runCompliance && parsed.transcriptFlag) {
      const transcriptPath = path.resolve(event.cwd, parsed.transcriptFlag);
      if (!fs.existsSync(transcriptPath)) return createCliUsageError(`Transcript file not found: ${transcriptPath}`);

      const registeredRuleIds = loadRegisteredRuleIds(event.cwd, event.flags);
      compliance = evaluateTranscriptJsonl(fs.readFileSync(transcriptPath, 'utf8'), {
        harness: parsed.harness,
        modelId: parsed.modelId,
        ...(parsed.threshold === undefined ? {} : { threshold: parsed.threshold }),
        ...(registeredRuleIds.length > 0 ? { registeredRuleIds } : {}),
      });
    }

    const ok = (loadMatrix?.ok ?? true) && (compliance?.summary.meetsThreshold ?? true);
    const rawText = parsed.json ? undefined : formatEvalText(loadMatrix, compliance, parsed.compact);
    const data = {
      mode,
      ...(loadMatrix === undefined ? {} : { loadMatrix }),
      ...(compliance === undefined ? {} : { compliance }),
    };

    if (!ok) {
      return createCliError(CLI_RESPONSE_TYPES.EVAL_FAILED, 'Evaluation failed', {
        statusCode: 422,
        exitCode: 1,
        ...(rawText === undefined ? {} : { rawText }),
        data,
      });
    }

    return createCliOk('Evaluation passed', data, { exitCode: 0, ...(rawText === undefined ? {} : { rawText }) });
  } catch (err: unknown) {
    return createCliUsageError(err instanceof Error ? err.message : String(err));
  }
};
