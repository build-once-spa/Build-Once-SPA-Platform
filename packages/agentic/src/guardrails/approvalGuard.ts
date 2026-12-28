import {
  classifyPromptIntent,
  collectOutOfGitCategories,
  isReadOnlyShellCommand,
} from './classifiers.ts';
import type {
  ApprovalAuditEntry,
  ApprovalDecisionCode,
  GuardActionKind,
  OutOfGitCategory,
  PreEditGuardInput,
  PreEditGuardResult,
  PromptIntent,
  ScopedApprovalToken,
} from './types.ts';

const READ_TOOLS = new Set(['read_file', 'view_file', 'grep_search', 'find_by_name', 'list_dir', 'search_web', 'git_status', 'git_diff', 'git_log', 'read']);
const SHELL_TOOLS = new Set(['run_command', 'bash', 'shell', 'exec']);
const normPath = (p: string): string => p.replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/+$/, '');

const inferAction = (toolName: string, explicit?: GuardActionKind): GuardActionKind => {
  if (explicit) return explicit;
  const lower = toolName.toLowerCase();

  if (READ_TOOLS.has(lower)) return 'read';
  if (SHELL_TOOLS.has(lower)) return 'execute';
  if (lower.includes('delete') || lower === 'rm') return 'delete';

  if (lower.includes('rename') || lower === 'mv') return 'rename';
  if (lower.includes('write')) return 'write';
  return 'edit';
};

const isGuardInput = (raw: unknown): raw is PreEditGuardInput =>
  typeof raw === 'object' && raw !== null && !Array.isArray(raw) &&
  typeof Reflect.get(raw, 'toolName') === 'string' && String(Reflect.get(raw, 'toolName')).trim().length > 0;

const buildResult = (
  allowed: boolean,
  code: ApprovalDecisionCode,
  reason: string,
  meta: {
    malformedPayload: boolean; promptIntent: PromptIntent; toolName: string; action: GuardActionKind;
    targetPaths: readonly string[]; protectedCategories: readonly OutOfGitCategory[]; approver: string | null;
    timestamp: string; beforeHashes?: Readonly<Record<string, string>>; afterHashes?: Readonly<Record<string, string>>;
  },
): PreEditGuardResult => {
  const decision = allowed ? 'allow' : 'deny';
  const protectedOutOfGit = meta.protectedCategories.length > 0;

  const auditEntry: ApprovalAuditEntry = {
    timestamp: meta.timestamp, decision, code, toolName: meta.toolName, action: meta.action,
    targetPaths: meta.targetPaths, protectedOutOfGit, protectedCategories: meta.protectedCategories,
    approver: meta.approver,
    ...(meta.beforeHashes ? { beforeHashes: meta.beforeHashes } : {}),
    ...(meta.afterHashes ? { afterHashes: meta.afterHashes } : {}),
    reason,
  };

  return {
    allowed, decision, code, malformedPayload: meta.malformedPayload, promptIntent: meta.promptIntent,
    protectedOutOfGit, protectedCategories: meta.protectedCategories, reason,
    ...(allowed ? {} : {
      proposedPreview: {
        paths: meta.targetPaths,
        summary: `Proposed ${meta.action} on ${meta.targetPaths.join(', ') || meta.toolName} awaits explicit scoped approval.`,
        risk: protectedOutOfGit ? 'high' : 'medium',
      },
    }),
    auditEntry,
  };
};

const validateApproval = (
  approval: ScopedApprovalToken | undefined, action: GuardActionKind, targetPaths: readonly string[],
  currentHashes: Readonly<Record<string, string>> | undefined, nowMs: number,
): { readonly ok: true } | { readonly ok: false; readonly code: ApprovalDecisionCode; readonly reason: string } => {
  if (approval?.rejected) return { ok: false, code: 'APPROVAL_REJECTED', reason: 'Approval was explicitly rejected; target files remain unchanged.' };
  if (!approval || !approval.approved) return { ok: false, code: 'APPROVAL_REQUIRED', reason: 'Explicit scoped approval is required before state-changing operations.' };
  if (approval.used) return { ok: false, code: 'APPROVAL_ALREADY_USED', reason: 'Approval token was already consumed; request fresh approval.' };
  if (approval.expiresAt && Date.parse(approval.expiresAt) < nowMs) return { ok: false, code: 'APPROVAL_EXPIRED', reason: 'Approval expired; request fresh approval.' };
  if (!approval.scope.actions.includes(action)) return { ok: false, code: 'APPROVAL_ACTION_MISMATCH', reason: `Approval scope does not include action "${action}".` };

  const approvedPaths = new Set(approval.scope.paths.map(normPath));
  if (action !== 'execute' && targetPaths.length === 0) return { ok: false, code: 'MISSING_MUTATION_TARGET', reason: 'State-changing file mutation requires explicit targetPaths.' };
  if (targetPaths.some((p) => !approvedPaths.has(normPath(p)))) return { ok: false, code: 'APPROVAL_PATH_MISMATCH', reason: 'One or more targetPaths are outside approved scope.paths.' };

  if (approval.scope.expectedTargetHashes && currentHashes) {
    for (const p of targetPaths) {
      const expected = approval.scope.expectedTargetHashes[p] ?? approval.scope.expectedTargetHashes[normPath(p)];
      const actual = currentHashes[p] ?? currentHashes[normPath(p)];
      if (expected !== undefined && actual !== expected) {
        return { ok: false, code: 'APPROVAL_STALE_TARGET_HASH', reason: `Target "${p}" changed since approval was granted; request fresh approval.` };
      }
    }
  }
  return { ok: true };
};

/** Evaluates pre-edit approval guardrails; denies unapproved mutations and fails open only on malformed payloads. */
export const evaluatePreEditApproval = (rawInput: unknown): PreEditGuardResult => {
  const nowIso = new Date().toISOString();
  if (!isGuardInput(rawInput)) {
    return buildResult(true, 'MALFORMED_PAYLOAD_FAIL_OPEN', 'Malformed guard payload; failing open without suppressing caller.', {
      malformedPayload: true, promptIntent: 'unknown', toolName: 'unknown', action: 'read',
      targetPaths: [], protectedCategories: [], approver: null, timestamp: nowIso,
    });
  }

  const nowDate = rawInput.now instanceof Date ? rawInput.now : rawInput.now ? new Date(rawInput.now) : new Date();
  const timestamp = Number.isNaN(nowDate.getTime()) ? nowIso : nowDate.toISOString();
  const action = inferAction(rawInput.toolName, rawInput.action);

  const targetPaths = rawInput.targetPaths ?? [];
  const promptIntent = classifyPromptIntent(rawInput.promptText);
  const protectedCategories = collectOutOfGitCategories(targetPaths);

  const baseMeta = {
    malformedPayload: false, promptIntent, toolName: rawInput.toolName, action, targetPaths,
    protectedCategories, approver: rawInput.approval?.approver ?? null, timestamp,
    ...(rawInput.currentTargetHashes ? { beforeHashes: rawInput.currentTargetHashes } : {}),
    ...(rawInput.afterTargetHashes ? { afterHashes: rawInput.afterTargetHashes } : {}),
  };

  if (action === 'read') return buildResult(true, 'READ_ONLY_TOOL', 'Read-only tool allowed.', baseMeta);

  if (action === 'execute' && rawInput.command && isReadOnlyShellCommand(rawInput.command)) {
    return buildResult(true, 'READ_ONLY_SHELL_COMMAND', 'Read-only shell command allowed.', baseMeta);
  }

  if (promptIntent === 'read-only-question') {
    return buildResult(false, 'READ_ONLY_QUESTION_BLOCKS_MUTATION', 'Read-only question cannot trigger state-changing edits; emit proposed plan/diff preview and await approval.', baseMeta);
  }

  const check = validateApproval(rawInput.approval, action, targetPaths, rawInput.currentTargetHashes, nowDate.getTime());
  return check.ok
    ? buildResult(true, 'APPROVED_SCOPED_MUTATION', 'Scoped approval verified for target paths and action.', baseMeta)
    : buildResult(false, check.code, check.reason, baseMeta);
};
