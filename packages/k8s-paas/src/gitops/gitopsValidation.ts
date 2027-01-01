import type { GitOpsProvider, GitOpsSyncMode } from './types.ts';

/** Supported GitOps controller providers. */
export const GITOPS_PROVIDERS: readonly GitOpsProvider[] = Object.freeze(['argocd', 'flux']);

/** Type guard for `GitOpsProvider`. */
export const isGitOpsProvider = (value: unknown): value is GitOpsProvider =>
  value === 'argocd' || value === 'flux';

/** Supported GitOps reconciliation sync modes. */
export const GITOPS_SYNC_MODES: readonly GitOpsSyncMode[] = Object.freeze(['automated', 'manual']);

/** Type guard for `GitOpsSyncMode`. */
export const isGitOpsSyncMode = (value: unknown): value is GitOpsSyncMode =>
  value === 'automated' || value === 'manual';
