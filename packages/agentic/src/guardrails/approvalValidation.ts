import type { ApprovalDecisionCode, GuardActionKind, ScopedApprovalToken } from './types.ts';

const normPath = (p: string): string => p.replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/+$/, '');

/** Validates a scoped approval token against action, target paths, expiry, and expected hashes. */
export const validateScopedApproval = (
  approval: ScopedApprovalToken | undefined,
  action: GuardActionKind,
  targetPaths: readonly string[],
  currentHashes: Readonly<Record<string, string>> | undefined,
  nowMs: number,
): { readonly ok: true } | { readonly ok: false; readonly code: ApprovalDecisionCode; readonly reason: string } => {
  if (approval?.rejected) {
    return {
      ok: false,
      code: 'APPROVAL_REJECTED',
      reason: 'Approval was explicitly rejected; target files remain unchanged.',
    };
  }
  if (!approval || !approval.approved) {
    return {
      ok: false,
      code: 'APPROVAL_REQUIRED',
      reason: 'Explicit scoped approval is required before state-changing operations.',
    };
  }

  if (approval.used) {
    return {
      ok: false,
      code: 'APPROVAL_ALREADY_USED',
      reason: 'Approval token was already consumed; request fresh approval.',
    };
  }
  if (approval.expiresAt && Date.parse(approval.expiresAt) < nowMs) {
    return {
      ok: false,
      code: 'APPROVAL_EXPIRED',
      reason: 'Approval expired; request fresh approval.',
    };
  }

  if (!approval.scope.actions.includes(action)) {
    return {
      ok: false,
      code: 'APPROVAL_ACTION_MISMATCH',
      reason: `Approval scope does not include action "${action}".`,
    };
  }

  const approvedPaths = new Set(approval.scope.paths.map(normPath));
  if (action !== 'execute' && targetPaths.length === 0) {
    return {
      ok: false,
      code: 'MISSING_MUTATION_TARGET',
      reason: 'State-changing file mutation requires explicit targetPaths.',
    };
  }
  if (targetPaths.some((p) => !approvedPaths.has(normPath(p)))) {
    return {
      ok: false,
      code: 'APPROVAL_PATH_MISMATCH',
      reason: 'One or more targetPaths are outside approved scope.paths.',
    };
  }

  if (approval.scope.expectedTargetHashes && currentHashes) {
    for (const p of targetPaths) {
      const expected = approval.scope.expectedTargetHashes[p] ?? approval.scope.expectedTargetHashes[normPath(p)];
      const actual = currentHashes[p] ?? currentHashes[normPath(p)];
      if (expected !== undefined && actual !== expected) {
        return {
          ok: false,
          code: 'APPROVAL_STALE_TARGET_HASH',
          reason: `Target "${p}" changed since approval was granted; request fresh approval.`,
        };
      }
    }
  }

  return { ok: true };
};
