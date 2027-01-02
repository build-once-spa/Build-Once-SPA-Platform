import { INVARIANT_RATCHET_MODE } from '@build-once-spa/contracts/governance';
import {
  hasValidIndivisibleRationale,
  resolveCriteriaCount,
  resolveEffortPoints,
  resolvePhaseCount,
  resolveRepoCount,
} from './taskSoftCapSignals.ts';
import { TICKET_TYPE_LABEL } from './ticketTypeLabels.ts';
import type {
  ResolvedTaskSoftCapPolicy,
  TaskSizingCalibrationReport,
  TaskSizingCalibrationSample,
  TaskSoftCapPolicy,
  TicketCreationFinding,
  TicketCreationInput,
} from './types.ts';

/** Default task-size soft-cap and 30-day PR calibration thresholds (`#435`). */
export const DEFAULT_TASK_SOFT_CAP_POLICY: ResolvedTaskSoftCapPolicy = {
  mode: INVARIANT_RATCHET_MODE.WARN,
  storyThresholdPoints: 3,
  storyThresholdRepos: 3,
  storyThresholdCriteria: 9,
  epicThresholdPoints: 5,
  epicThresholdRepos: 5,
  epicThresholdPhases: 2,
  calibrationOversizedRateMax: 0.2,
};

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const OVERSIZED_PR_LOC = 750;

/** Evaluates ticket complexity against Story/Epic soft caps (`#435`), honoring `## Indivisible Rationale` escapes. */
export const evaluateTaskSoftCap = (
  input: TicketCreationInput,
  policy: TaskSoftCapPolicy = {},
): readonly TicketCreationFinding[] => {
  const cfg: ResolvedTaskSoftCapPolicy = { ...DEFAULT_TASK_SOFT_CAP_POLICY, ...policy };
  if (cfg.mode === INVARIANT_RATCHET_MODE.OFF) return [];

  const lowered = new Set(input.labels.map((l) => l.trim().toLowerCase()).filter(Boolean));
  if (lowered.has(TICKET_TYPE_LABEL.EPIC) || hasValidIndivisibleRationale(input.body)) return [];

  const severity: 'error' | 'warn' = cfg.mode === 'enforce' ? 'error' : 'warn';
  const points = resolveEffortPoints(input);
  const repos = resolveRepoCount(input);
  const criteria = resolveCriteriaCount(input);
  const phases = resolvePhaseCount(input);

  if ((points !== undefined && points > cfg.epicThresholdPoints) || repos >= cfg.epicThresholdRepos || phases >= cfg.epicThresholdPhases) {
    return [{
      code: 'TASK_SHOULD_BE_EPIC',
      severity,
      message: `Ticket exceeds Epic threshold (points=${points ?? 0}>${cfg.epicThresholdPoints}, repos=${repos}>=${cfg.epicThresholdRepos}, phases=${phases}>=${cfg.epicThresholdPhases}); promote to type:epic with Story breakdown or add ## Indivisible Rationale (reason + owner).`,
    }];
  }

  if (!lowered.has(TICKET_TYPE_LABEL.STORY) && (lowered.has(TICKET_TYPE_LABEL.TASK) || lowered.has(TICKET_TYPE_LABEL.BUG))) {
    if ((points !== undefined && points > cfg.storyThresholdPoints) || repos >= cfg.storyThresholdRepos || criteria >= cfg.storyThresholdCriteria) {
      return [{
        code: 'TASK_EXCEEDS_SOFT_CAP',
        severity,
        message: `Task exceeds Story soft cap (points=${points ?? 0}>${cfg.storyThresholdPoints}, repos=${repos}>=${cfg.storyThresholdRepos}, ac=${criteria}>=${cfg.storyThresholdCriteria}); convert to type:story with <=3 pt atomic tasks or add ## Indivisible Rationale (reason + owner).`,
      }];
    }
  }

  return [];
};

/** Audits rolling 30-day `type:task` PR sizing drift against `maxRate` (`> 750` LOC or `chore:large-diff-approved`). */
export const evaluateTaskSizingCalibration = (
  samples: readonly TaskSizingCalibrationSample[],
  maxRate = DEFAULT_TASK_SOFT_CAP_POLICY.calibrationOversizedRateMax,
  referenceDate?: Date | string,
): TaskSizingCalibrationReport => {
  const refMs = referenceDate === undefined ? Date.now() : new Date(referenceDate).getTime();
  const cutoffMs = refMs - THIRTY_DAYS_MS;

  const taskSamples = samples.filter((sample) => {
    if (sample.mergedAt) {
      const mergedMs = Date.parse(sample.mergedAt);
      if (Number.isFinite(mergedMs) && mergedMs < cutoffMs) return false;
    }
    if (sample.issueType !== undefined) return sample.issueType.trim().toLowerCase() === 'task';
    const typeLabels = (sample.labels ?? []).map((l) => l.trim().toLowerCase()).filter((l) => l.startsWith('type:'));
    return typeLabels.length === 0 || typeLabels.includes(TICKET_TYPE_LABEL.TASK);
  });

  const oversizedCount = taskSamples.filter((s) =>
    s.diffLines > OVERSIZED_PR_LOC
    || s.largeDiffApproved === true
    || (s.labels ?? []).some((l) => l.trim().toLowerCase() === 'chore:large-diff-approved'),
  ).length;
  const totalCount = taskSamples.length;
  const rate = totalCount === 0 ? 0 : oversizedCount / totalCount;

  const ok = rate <= maxRate;
  const findings: TicketCreationFinding[] = ok ? [] : [{
    code: 'TASK_SIZING_CALIBRATION_DRIFT',
    severity: 'warn',
    message: `Rolling 30-day oversized task PR rate ${(rate * 100).toFixed(1)}% (${oversizedCount}/${totalCount}) exceeds max ${(maxRate * 100).toFixed(1)}%; tighten soft-cap mode or Story splitting.`,
  }];

  return {
    ok,
    oversizedCount,
    totalCount,
    rate,
    maxRate,
    findings,
  };
};
