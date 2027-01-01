/** Frozen closed-world map of supported GitOps controller providers. */
export const GITOPS_PROVIDER = Object.freeze({
  ARGOCD: 'argocd',
  FLUX: 'flux',
} as const);

/** Supported GitOps controller providers. */
export type GitOpsProvider = (typeof GITOPS_PROVIDER)[keyof typeof GITOPS_PROVIDER];

/** Supported GitOps controller providers. */
export const GITOPS_PROVIDERS: readonly GitOpsProvider[] = Object.freeze(Object.values(GITOPS_PROVIDER));

const GITOPS_PROVIDER_SET: ReadonlySet<string> = new Set(GITOPS_PROVIDERS);

/** Type guard for `GitOpsProvider`. */
export const isGitOpsProvider = (value: unknown): value is GitOpsProvider =>
  typeof value === 'string' && GITOPS_PROVIDER_SET.has(value);

/** Frozen closed-world map of supported GitOps reconciliation sync modes. */
export const GITOPS_SYNC_MODE = Object.freeze({
  AUTOMATED: 'automated',
  MANUAL: 'manual',
} as const);

/** Supported GitOps reconciliation sync modes. */
export type GitOpsSyncMode = (typeof GITOPS_SYNC_MODE)[keyof typeof GITOPS_SYNC_MODE];

/** Supported GitOps reconciliation sync modes. */
export const GITOPS_SYNC_MODES: readonly GitOpsSyncMode[] = Object.freeze(Object.values(GITOPS_SYNC_MODE));

const GITOPS_SYNC_MODE_SET: ReadonlySet<string> = new Set(GITOPS_SYNC_MODES);

/** Type guard for `GitOpsSyncMode`. */
export const isGitOpsSyncMode = (value: unknown): value is GitOpsSyncMode =>
  typeof value === 'string' && GITOPS_SYNC_MODE_SET.has(value);
