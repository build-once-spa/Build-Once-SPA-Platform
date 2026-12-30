import { DEFAULT_CHANGESET_POLICY } from '../config/defaults/changesetDefaults.ts';
import type { ResolvedGovernanceConfig } from '../config/types/resolved.ts';
import { evaluateChangeset } from '../pr/prGate.ts';
import { runPublishSafetyAudit } from '../validators/publishSafetyAudit.ts';
import type { ChangesetInput, ChangesetReport } from './types.ts';

/** Input payload for pre-submit changeset validation before any forge CLI call. */
export interface ChangeSubmissionInput extends ChangesetInput {
  readonly rootDir?: string;
}

/** Result returned by `ChangeSubmissionPort.validateSubmission`. */
export interface ChangeSubmissionValidationResult {
  readonly ok: boolean;
  readonly report: ChangesetReport;
  readonly publishSafetyOk: boolean;
  readonly errors: readonly string[];
}

/** Provider-agnostic port for validating a draft PR/MR before invoking a forge CLI. */
export interface ChangeSubmissionPort {
  validateSubmission(
    input: ChangeSubmissionInput,
    policy?: ResolvedGovernanceConfig['prPolicy'],
  ): Promise<ChangeSubmissionValidationResult>;
}

const buildPreSubmitPolicy = (
  base: ResolvedGovernanceConfig['prPolicy'],
): ResolvedGovernanceConfig['prPolicy'] => ({
  ...base,
  requiredBodySectionsMode: 'error',
  conventionalTitle: { ...base.conventionalTitle, enabled: true, mode: 'error' },
  ticketPolicy: { ...base.ticketPolicy, mode: 'error' },
  diffSizeBudget: {
    ...base.diffSizeBudget,
    mode: 'error',
    maxLines: Math.min(base.diffSizeBudget.maxLines ?? 750, 750),
  },
  operationalChecklist: { ...base.operationalChecklist, enabled: true, mode: 'error' },
  publishSafety: { ...base.publishSafety, enabled: true },
});

/** Creates a provider-agnostic `ChangeSubmissionPort` wrapping `evaluateChangeset` and publish safety checks. */
export const createChangeSubmissionPort = (): ChangeSubmissionPort => ({
  validateSubmission: async (input, policy = DEFAULT_CHANGESET_POLICY) => {
    const strictPolicy = buildPreSubmitPolicy(policy);
    const report = evaluateChangeset(input, strictPolicy);
    const errors = report.findings.filter((f) => f.severity === 'error').map((f) => f.message);

    let publishSafetyOk = true;
    if (input.rootDir) {
      const safety = runPublishSafetyAudit({ rootDir: input.rootDir });
      publishSafetyOk = safety.ok;
      if (!safety.ok) {
        for (const finding of safety.findings) {
          errors.push(`publish-safety (${finding.file}): ${finding.message}`);
        }
      }
    }

    return {
      ok: report.ok && publishSafetyOk,
      report,
      publishSafetyOk,
      errors,
    };
  },
});
