import { PR_NAMESPACE_METADATA } from '../preview/prNamespace.ts';
import { K8S_NAMESPACE_PHASE, REAPER_DECISION_ACTION } from './reaperEnums.ts';
import type {
  K8sNamespaceRecord,
  ReaperNamespaceDecision,
  ReaperOptions,
} from './types.ts';

/** Protected system namespaces that the TTL reaper MUST NEVER delete. */
export const PROTECTED_SYSTEM_NAMESPACES: ReadonlySet<string> = new Set([
  'default', 'kube-system', 'kube-public', 'kube-node-lease',
  'gateway-system', 'cert-manager', 'ingress-nginx', 'monitoring',
]);

const PR_NAMESPACE_RE = /^pr-([1-9]\d*)-[a-z0-9-]+$/;

const resolveDeleteAction = (outcome: 'deleted' | 'terminating' | 'not-found'): ReaperNamespaceDecision['action'] =>
  outcome === 'deleted'
    ? REAPER_DECISION_ACTION.DELETED
    : outcome === 'terminating'
      ? REAPER_DECISION_ACTION.ALREADY_TERMINATING
      : REAPER_DECISION_ACTION.NOT_FOUND;

/** Evaluates a single namespace against protection, PR metadata, and TTL expiry rules. */
export const evaluateNamespace = async (
  ns: K8sNamespaceRecord,
  nowMs: number,
  options: ReaperOptions,
): Promise<ReaperNamespaceDecision> => {
  if (PROTECTED_SYSTEM_NAMESPACES.has(ns.name) || ns.name.startsWith('kube-')) {
    return {
      namespace: ns.name,
      action: REAPER_DECISION_ACTION.SKIPPED_PROTECTED,
      reason: 'Protected system namespace.',
    };
  }

  const nameMatch = PR_NAMESPACE_RE.exec(ns.name);
  const prAnnotation = ns.annotations?.[PR_NAMESPACE_METADATA.prNumberAnnotation];

  if (!nameMatch || (!prAnnotation && ns.labels?.[PR_NAMESPACE_METADATA.previewLabel] !== 'true')) {
    return {
      namespace: ns.name,
      action: REAPER_DECISION_ACTION.SKIPPED_NON_PR,
      reason: 'Namespace does not match ephemeral PR naming and preview metadata.',
    };
  }

  const prNumber = Number(prAnnotation ?? nameMatch[1]);

  if (!Number.isInteger(prNumber) || prNumber <= 0) {
    return {
      namespace: ns.name,
      action: REAPER_DECISION_ACTION.SKIPPED_NON_PR,
      reason: 'Invalid PR number metadata.',
    };
  }

  if (options.prNumber !== undefined && prNumber !== options.prNumber) {
    return {
      namespace: ns.name,
      prNumber,
      action: REAPER_DECISION_ACTION.SKIPPED_PR_FILTER,
      reason: `Filtered out (targeting PR #${options.prNumber}).`,
    };
  }

  if (ns.phase === K8S_NAMESPACE_PHASE.TERMINATING) {
    return {
      namespace: ns.name,
      prNumber,
      action: REAPER_DECISION_ACTION.ALREADY_TERMINATING,
      reason: 'Namespace is already terminating.',
    };
  }

  const expiresAt = ns.annotations?.[PR_NAMESPACE_METADATA.expiresAtAnnotation];

  if (!expiresAt) {
    return {
      namespace: ns.name,
      prNumber,
      action: REAPER_DECISION_ACTION.SKIPPED_INVALID_TTL,
      reason: `Missing ${PR_NAMESPACE_METADATA.expiresAtAnnotation} annotation; failing closed.`,
    };
  }

  const expiresMs = Date.parse(expiresAt);

  if (Number.isNaN(expiresMs)) {
    return {
      namespace: ns.name,
      prNumber,
      expiresAt,
      action: REAPER_DECISION_ACTION.SKIPPED_INVALID_TTL,
      reason: `Malformed ${PR_NAMESPACE_METADATA.expiresAtAnnotation} timestamp "${expiresAt}"; failing closed.`,
    };
  }

  if (expiresMs > nowMs) {
    return {
      namespace: ns.name,
      prNumber,
      expiresAt,
      action: REAPER_DECISION_ACTION.SKIPPED_NOT_EXPIRED,
      reason: `TTL expires at ${expiresAt}.`,
    };
  }

  if (options.dryRun) {
    return {
      namespace: ns.name,
      prNumber,
      expiresAt,
      action: REAPER_DECISION_ACTION.WOULD_DELETE,
      reason: `Expired at ${expiresAt} (dry-run).`,
      ...(ns.resourceUsage ? { reclaimed: ns.resourceUsage } : {}),
    };
  }

  const outcome = await options.client.deleteNamespace(ns.name, { dryRun: false });

  return {
    namespace: ns.name,
    prNumber,
    expiresAt,
    action: resolveDeleteAction(outcome),
    reason: `Expired at ${expiresAt}; delete returned "${outcome}".`,
    ...(outcome === 'deleted' && ns.resourceUsage ? { reclaimed: ns.resourceUsage } : {}),
  };
};
