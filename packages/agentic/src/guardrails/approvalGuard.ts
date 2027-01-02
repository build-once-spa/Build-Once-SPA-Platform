import {
  buildGuardResult,
  inferGuardAction,
  isGuardInput,
  validateScopedApproval,
} from './approvalGuardHelpers.ts';
import {
  classifyPromptIntent,
  collectOutOfGitCategories,
  isReadOnlyShellCommand,
} from './classifiers.ts';
import type { PreEditGuardResult } from './types.ts';

/** Evaluates pre-edit approval guardrails; denies unapproved mutations and fails open only on malformed payloads. */
export const evaluatePreEditApproval = (rawInput: unknown): PreEditGuardResult => {
  const nowIso = new Date().toISOString();
  if (!isGuardInput(rawInput)) {
    return buildGuardResult(
      true,
      'MALFORMED_PAYLOAD_FAIL_OPEN',
      'Malformed guard payload; failing open without suppressing caller.',
      {
        malformedPayload: true,
        promptIntent: 'unknown',
        toolName: 'unknown',
        action: 'read',
        targetPaths: [],
        protectedCategories: [],
        approver: null,
        timestamp: nowIso,
      },
    );
  }

  const nowDate = rawInput.now instanceof Date ? rawInput.now : rawInput.now ? new Date(rawInput.now) : new Date();
  const timestamp = Number.isNaN(nowDate.getTime()) ? nowIso : nowDate.toISOString();
  const action = inferGuardAction(rawInput.toolName, rawInput.action);

  const targetPaths = rawInput.targetPaths ?? [];
  const promptIntent = classifyPromptIntent(rawInput.promptText);
  const protectedCategories = collectOutOfGitCategories(targetPaths);

  const baseMeta = {
    malformedPayload: false,
    promptIntent,
    toolName: rawInput.toolName,
    action,
    targetPaths,
    protectedCategories,
    approver: rawInput.approval?.approver ?? null,
    timestamp,
    ...(rawInput.currentTargetHashes ? { beforeHashes: rawInput.currentTargetHashes } : {}),
    ...(rawInput.afterTargetHashes ? { afterHashes: rawInput.afterTargetHashes } : {}),
  };

  if (action === 'read') return buildGuardResult(true, 'READ_ONLY_TOOL', 'Read-only tool allowed.', baseMeta);

  if (action === 'execute' && rawInput.command && isReadOnlyShellCommand(rawInput.command)) {
    return buildGuardResult(true, 'READ_ONLY_SHELL_COMMAND', 'Read-only shell command allowed.', baseMeta);
  }

  if (promptIntent === 'read-only-question') {
    return buildGuardResult(
      false,
      'READ_ONLY_QUESTION_BLOCKS_MUTATION',
      'Read-only question cannot trigger state-changing edits; emit proposed plan/diff preview and await approval.',
      baseMeta,
    );
  }

  const check = validateScopedApproval(rawInput.approval, action, targetPaths, rawInput.currentTargetHashes, nowDate.getTime());
  return check.ok
    ? buildGuardResult(true, 'APPROVED_SCOPED_MUTATION', 'Scoped approval verified for target paths and action.', baseMeta)
    : buildGuardResult(false, check.code, check.reason, baseMeta);
};
