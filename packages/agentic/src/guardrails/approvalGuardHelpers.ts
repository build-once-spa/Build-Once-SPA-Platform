import { POLICY_VERDICT } from '#agentic/constants/policyVerdicts';
import { validateScopedApproval } from './approvalValidation.ts';
import type {
  ApprovalAuditEntry,
  ApprovalDecisionCode,
  GuardActionKind,
  OutOfGitCategory,
  PreEditGuardInput,
  PreEditGuardResult,
  PromptIntent,
} from './types.ts';

export { validateScopedApproval };

const READ_TOOLS = new Set([
  'read_file',
  'view_file',
  'grep_search',
  'find_by_name',
  'list_dir',
  'search_web',
  'git_status',
  'git_diff',
  'git_log',
  'read',
]);

const SHELL_TOOLS = new Set(['run_command', 'bash', 'shell', 'exec']);

/** Infers the guard action kind from a tool name or explicit override. */
export const inferGuardAction = (toolName: string, explicit?: GuardActionKind): GuardActionKind => {
  if (explicit) return explicit;

  const lower = toolName.toLowerCase();
  if (READ_TOOLS.has(lower)) return 'read';
  if (SHELL_TOOLS.has(lower)) return 'execute';

  if (lower.includes('delete') || lower === 'rm') return 'delete';
  if (lower.includes('rename') || lower === 'mv') return 'rename';
  if (lower.includes('write')) return 'write';
  return 'edit';
};

/** Type guard verifying that a raw guard payload has a non-empty `toolName`. */
export const isGuardInput = (raw: unknown): raw is PreEditGuardInput =>
  typeof raw === 'object'
  && raw !== null
  && !Array.isArray(raw)
  && typeof Reflect.get(raw, 'toolName') === 'string'
  && String(Reflect.get(raw, 'toolName')).trim().length > 0;

/** Builds a structured `PreEditGuardResult` including audit entry and preview. */
export const buildGuardResult = (
  allowed: boolean,
  code: ApprovalDecisionCode,
  reason: string,
  meta: {
    malformedPayload: boolean;
    promptIntent: PromptIntent;
    toolName: string;
    action: GuardActionKind;
    targetPaths: readonly string[];
    protectedCategories: readonly OutOfGitCategory[];
    approver: string | null;
    timestamp: string;
    beforeHashes?: Readonly<Record<string, string>>;
    afterHashes?: Readonly<Record<string, string>>;
  },
): PreEditGuardResult => {
  const decision = allowed ? POLICY_VERDICT.ALLOW : POLICY_VERDICT.DENY;
  const protectedOutOfGit = meta.protectedCategories.length > 0;

  const auditEntry: ApprovalAuditEntry = {
    timestamp: meta.timestamp,
    decision,
    code,
    toolName: meta.toolName,
    action: meta.action,
    targetPaths: meta.targetPaths,
    protectedOutOfGit,
    protectedCategories: meta.protectedCategories,
    approver: meta.approver,
    ...(meta.beforeHashes ? { beforeHashes: meta.beforeHashes } : {}),
    ...(meta.afterHashes ? { afterHashes: meta.afterHashes } : {}),
    reason,
  };

  return {
    allowed,
    decision,
    code,
    malformedPayload: meta.malformedPayload,
    promptIntent: meta.promptIntent,
    protectedOutOfGit,
    protectedCategories: meta.protectedCategories,
    reason,
    ...(allowed
      ? {}
      : {
        proposedPreview: {
          paths: meta.targetPaths,
          summary: `Proposed ${meta.action} on ${meta.targetPaths.join(', ') || meta.toolName} awaits explicit scoped approval.`,
          risk: protectedOutOfGit ? 'high' : 'medium',
        },
      }),
    auditEntry,
  };
};
