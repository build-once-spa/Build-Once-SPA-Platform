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
import type { AgenticCliEvent, AgenticCliResponse } from '../types.ts';

const VALID_SUBCOMMANDS = new Set(['load-matrix', 'compliance', 'all']);

const usageErr = (message: string): AgenticCliResponse => ({
  statusCode: 400,
  ok: false,
  exitCode: 2,
  body: { code: 400, type: 'USAGE_ERROR', message },
});

/** Handles `build-once-agentic eval [load-matrix|compliance|all] [flags]`. */
export const handleAgenticEval = async (event: AgenticCliEvent): Promise<AgenticCliResponse> => {
  const rawSub = event.args?.[0];
  if (rawSub !== undefined && !VALID_SUBCOMMANDS.has(rawSub)) {
    return usageErr('Usage: build-once-agentic eval [load-matrix|compliance|all] [--home <dir>] [--workspace <dir>] [--transcript <file>] [--compact] [--json]');
  }

  try {
    const parsed = parseEvalCliFlags(event.flags);
    const mode = rawSub ?? (parsed.transcriptFlag ? 'compliance' : 'load-matrix');
    const runLoadMatrix = mode === 'load-matrix' || mode === 'all';
    const runCompliance = mode === 'compliance' || mode === 'all';

    if (runCompliance && !parsed.transcriptFlag) {
      return usageErr('Missing --transcript <file> for compliance evaluation.');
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
      if (!fs.existsSync(transcriptPath)) return usageErr(`Transcript file not found: ${transcriptPath}`);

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

    return {
      statusCode: ok ? 200 : 422,
      ok,
      exitCode: ok ? 0 : 1,
      ...(rawText === undefined ? {} : { rawText }),
      body: {
        code: ok ? 200 : 422,
        type: ok ? 'OK' : 'EVAL_FAILED',
        message: ok ? 'Evaluation passed' : 'Evaluation failed',
        data: { mode, ...(loadMatrix === undefined ? {} : { loadMatrix }), ...(compliance === undefined ? {} : { compliance }) },
      },
    };
  } catch (err: unknown) {
    return usageErr(err instanceof Error ? err.message : String(err));
  }
};
