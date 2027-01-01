import type { CompileK8sManifestsOptions, K8sManifestObject } from '../compiler/types.ts';

/** Supported GitOps controller providers. */
export type GitOpsProvider = 'argocd' | 'flux';

/** Supported GitOps reconciliation sync modes. */
export type GitOpsSyncMode = 'automated' | 'manual';

/** Single deterministic file within a generated GitOps bundle. */
export interface GitOpsBundleFile {
  readonly path: string;
  readonly content: string;
}

/** Options controlling `emitGitOpsBundle`. */
export interface GitOpsBundleOptions {
  readonly provider: GitOpsProvider;
  readonly repoUrl: string;
  readonly targetRevision?: string;
  readonly basePath?: string;
  readonly syncMode?: GitOpsSyncMode;
  readonly prune?: boolean;
  readonly selfHeal?: boolean;
  readonly argocdProject?: string;
  readonly argocdNamespace?: string;
  readonly fluxNamespace?: string;
  readonly fluxSourceName?: string;
  readonly fluxInterval?: string;
  readonly compileOptions?: CompileK8sManifestsOptions;
}

/** Deterministic GitOps directory/bundle output for Argo CD or Flux v2. */
export interface GitOpsBundle {
  readonly provider: GitOpsProvider;
  readonly workloadName: string;
  readonly namespace: string;
  readonly channel: string;
  readonly environment: string;
  readonly basePath: string;
  readonly rootManifest: K8sManifestObject;
  readonly kustomizationManifest: K8sManifestObject;
  readonly resources: readonly K8sManifestObject[];
  readonly files: readonly GitOpsBundleFile[];
}
