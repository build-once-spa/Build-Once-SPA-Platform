import fs from 'node:fs';
import path from 'node:path';
import {
  formatRubricListText,
  formatSemanticReviewText,
  loadModulesInputFile,
  parseSemanticReviewFlags,
} from '#agentic/semanticReview/cliHelpers';
import { isSemanticReviewError } from '#agentic/semanticReview/errors';
import { selectDeterministicEvidence } from '#agentic/semanticReview/evidenceSelector';
import { DEFAULT_RUBRIC_REGISTRY } from '#agentic/semanticReview/rubricRegistry';
import { runSemanticReviewPass } from '#agentic/semanticReview/runSemanticReviewPass';
import type { AgenticCliEvent, AgenticCliResponse } from '../types.ts';

const usageErr = (message: string): AgenticCliResponse => ({
  statusCode: 400,
  ok: false,
  exitCode: 2,
  body: { code: 400, type: 'USAGE_ERROR', message },
});

const writeOutputFile = (cwd: string, outPath: string, data: unknown): void => {
  const resolved = path.resolve(cwd, outPath);
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  fs.writeFileSync(resolved, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
};

/** Handles `build-once-agentic semantic-review [flags]`. */
export const handleAgenticSemanticReview = async (event: AgenticCliEvent): Promise<AgenticCliResponse> => {
  try {
    const parsed = parseSemanticReviewFlags(event.flags);

    if (parsed.listRubrics) {
      const rubrics = DEFAULT_RUBRIC_REGISTRY.list();
      const rawText = parsed.json ? undefined : formatRubricListText(rubrics, parsed.compact);
      return {
        statusCode: 200,
        ok: true,
        exitCode: 0,
        ...(rawText === undefined ? {} : { rawText }),
        body: { code: 200, type: 'OK', message: 'Registered semantic review rubrics', data: { rubrics } },
      };
    }

    if (!parsed.inputPath) {
      return usageErr(
        'Missing --input <file>. Usage: build-once-agentic semantic-review --input <modules.json> [--rubric <id>] [--select-only] [--json]',
      );
    }

    const loaded = loadModulesInputFile(event.cwd, parsed.inputPath);
    const targetRef = parsed.targetRef !== 'HEAD' ? parsed.targetRef : (loaded.targetRef ?? parsed.targetRef);

    if (parsed.selectOnly) {
      const packet = selectDeterministicEvidence(targetRef, loaded.modules, parsed.selection);
      if (parsed.outPath && !parsed.dryRun) writeOutputFile(event.cwd, parsed.outPath, packet);
      const rawText = parsed.json ? undefined : formatSemanticReviewText(packet, parsed.compact);
      return {
        statusCode: 200,
        ok: true,
        exitCode: 0,
        ...(rawText === undefined ? {} : { rawText }),
        body: { code: 200, type: 'OK', message: 'Deterministic evidence packet selected', data: packet },
      };
    }

    const result = await runSemanticReviewPass({
      targetRef,
      modules: loaded.modules,
      ...(parsed.rubricId === undefined ? {} : { rubricId: parsed.rubricId }),
      ...(parsed.rubricVersion === undefined ? {} : { rubricVersion: parsed.rubricVersion }),
      selection: parsed.selection,
      ...(event.services.semanticReviewer === undefined ? {} : { reviewer: event.services.semanticReviewer }),
      ...(event.services.now === undefined ? {} : { now: event.services.now }),
    });

    if (parsed.outPath && !parsed.dryRun) writeOutputFile(event.cwd, parsed.outPath, result);
    const rawText = parsed.json ? undefined : formatSemanticReviewText(result, parsed.compact);
    return {
      statusCode: 200,
      ok: true,
      exitCode: 0,
      ...(rawText === undefined ? {} : { rawText }),
      body: { code: 200, type: 'OK', message: 'Semantic review pass completed', data: result },
    };
  } catch (err: unknown) {
    if (isSemanticReviewError(err)) {
      return {
        statusCode: 422,
        ok: false,
        exitCode: 1,
        body: { code: 422, type: err.code, message: err.message, ...(err.details.length > 0 ? { data: { details: err.details } } : {}) },
      };
    }
    return usageErr(err instanceof Error ? err.message : String(err));
  }
};
