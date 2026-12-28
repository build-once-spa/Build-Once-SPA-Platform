export { evaluatePreEditApproval } from './approvalGuard.ts';
export {
  classifyPromptIntent,
  isProtectedOutOfGitPath,
  isReadOnlyShellCommand,
} from './classifiers.ts';
export type {
  ApprovalAuditEntry,
  ApprovalDecisionCode,
  GuardActionKind,
  GuardDecision,
  OutOfGitCategory,
  PreEditGuardInput,
  PreEditGuardResult,
  PromptIntent,
  ProposedDiffPreview,
  ScopedApprovalScope,
  ScopedApprovalToken,
} from './types.ts';
