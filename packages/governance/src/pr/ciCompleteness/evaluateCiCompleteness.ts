import { CHECK_RUN_CONCLUSION, CHECK_RUN_STATUS } from './checkRunEnums.ts';
import { CI_COMPLETENESS_STATE } from './enums.ts';
import type {
  CheckRunConclusion,
  CiCompletenessInput,
  CiCompletenessReport,
  CiCompletenessState,
  ObservedCheckRun,
} from './types.ts';

const HARD_FAILURE_CONCLUSIONS: ReadonlySet<CheckRunConclusion> = new Set([
  CHECK_RUN_CONCLUSION.FAILURE,
  CHECK_RUN_CONCLUSION.TIMED_OUT,
  CHECK_RUN_CONCLUSION.ACTION_REQUIRED,
]);

const REQUIRED_ONLY_FAILURE_CONCLUSIONS: ReadonlySet<CheckRunConclusion> = new Set([
  CHECK_RUN_CONCLUSION.SKIPPED,
  CHECK_RUN_CONCLUSION.CANCELLED,
]);

const isRunFailed = (run: ObservedCheckRun, isRequired: boolean): boolean => {
  if (run.status !== CHECK_RUN_STATUS.COMPLETED) return false;
  if (!run.conclusion) return true;
  if (HARD_FAILURE_CONCLUSIONS.has(run.conclusion)) return true;

  return isRequired && REQUIRED_ONLY_FAILURE_CONCLUSIONS.has(run.conclusion);
};

const resolveState = (
  expectedHeadSha: string,
  matchedCount: number,
  staleCount: number,
  failedChecks: readonly string[],
  missingExpectedChecks: readonly string[],
  pendingChecks: readonly string[],
): CiCompletenessState => {
  if (expectedHeadSha.trim().length === 0 || (matchedCount === 0 && staleCount > 0)) {
    return CI_COMPLETENESS_STATE.SHA_MISMATCH;
  }
  if (failedChecks.length > 0) return CI_COMPLETENESS_STATE.FAILED;
  if (missingExpectedChecks.length > 0) return CI_COMPLETENESS_STATE.MISSING_EXPECTED;

  return pendingChecks.length > 0 ? CI_COMPLETENESS_STATE.PENDING : CI_COMPLETENESS_STATE.COMPLETE_PASS;
};

const formatVerdictMessage = (
  state: CiCompletenessState,
  expectedHeadSha: string,
  completedCount: number,
  expectedCount: number,
  missingExpectedChecks: readonly string[],
  pendingChecks: readonly string[],
  failedChecks: readonly string[],
): string => {
  const shortSha = expectedHeadSha.slice(0, 7) || '<empty>';

  if (state === CI_COMPLETENESS_STATE.COMPLETE_PASS) {
    return `CI completeness passed for ${shortSha}: ${completedCount} completed, ${expectedCount} expected.`;
  }
  if (state === CI_COMPLETENESS_STATE.SHA_MISMATCH) {
    return `SHA_MISMATCH: no check runs matched expected head SHA ${shortSha}.`;
  }

  if (state === CI_COMPLETENESS_STATE.FAILED) return `FAILED for ${shortSha}: ${failedChecks.join(', ')}.`;
  if (state === CI_COMPLETENESS_STATE.MISSING_EXPECTED) {
    return `MISSING_EXPECTED for ${shortSha}: ${missingExpectedChecks.join(', ')}.`;
  }

  return `PENDING for ${shortSha}: ${pendingChecks.join(', ')}.`;
};

/** Evaluates SHA-bound remote CI completeness against expected check names. */
export const evaluateCiCompleteness = (input: CiCompletenessInput): CiCompletenessReport => {
  const expectedHeadSha = input.expectedHeadSha.trim();
  const uniqueExpected = [...new Set(input.expectedChecks.map((name) => name.trim()).filter(Boolean))];
  const expectedSet = new Set(uniqueExpected);

  const matchingRuns = input.observedChecks.filter((run) => run.headSha === expectedHeadSha);
  const staleHeadShaCount = input.observedChecks.length - matchingRuns.length;

  const byName = new Map<string, ObservedCheckRun>();
  for (const run of matchingRuns) byName.set(run.name, run);

  const missingExpectedChecks = uniqueExpected.filter((name) => !byName.has(name));
  const pendingChecks: string[] = [];
  const failedChecks: string[] = [];
  let completedCount = 0;

  for (const run of byName.values()) {
    if (run.status !== CHECK_RUN_STATUS.COMPLETED) {
      pendingChecks.push(run.name);
      continue;
    }

    completedCount += 1;
    if (isRunFailed(run, expectedSet.has(run.name))) failedChecks.push(run.name);
  }

  const state = resolveState(
    expectedHeadSha,
    matchingRuns.length,
    staleHeadShaCount,
    failedChecks,
    missingExpectedChecks,
    pendingChecks,
  );

  return {
    ok: state === CI_COMPLETENESS_STATE.COMPLETE_PASS,
    state,
    expectedHeadSha,
    matchedHeadShaCount: matchingRuns.length,
    staleHeadShaCount,
    completedCount,
    expectedCount: uniqueExpected.length,
    totalObservedCount: input.observedChecks.length,
    missingExpectedChecks,
    pendingChecks,
    failedChecks,
    message: formatVerdictMessage(
      state,
      expectedHeadSha,
      completedCount,
      uniqueExpected.length,
      missingExpectedChecks,
      pendingChecks,
      failedChecks,
    ),
  };
};
