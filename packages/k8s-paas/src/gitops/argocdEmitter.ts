import type { CompiledK8sManifests, K8sManifestObject } from '../compiler/types.ts';
import { PR_NAMESPACE_METADATA } from '../preview/prNamespace.ts';
import { GITOPS_SYNC_MODE } from './gitopsValidation.ts';
import type { GitOpsBundleOptions, GitOpsSyncMode } from './types.ts';

/** Builds an Argo CD `argoproj.io/v1alpha1` `Application` manifest targeting the compiled Kustomize path. */
export const buildArgoCdApplication = (
  compiled: CompiledK8sManifests,
  basePath: string,
  syncMode: GitOpsSyncMode,
  options: GitOpsBundleOptions,
): K8sManifestObject => {
  const argocdNamespace = options.argocdNamespace ?? 'argocd';
  const project = options.argocdProject ?? 'default';
  const targetRevision = options.targetRevision ?? 'main';
  const prune = options.prune ?? true;
  const selfHeal = options.selfHeal ?? true;

  const syncPolicy: Record<string, unknown> = {
    syncOptions: ['CreateNamespace=false', 'ServerSideApply=true'],
    ...(syncMode === GITOPS_SYNC_MODE.AUTOMATED
      ? {
        automated: {
          prune,
          selfHeal,
        },
      }
      : {}),
  };

  return {
    apiVersion: 'argoproj.io/v1alpha1',
    kind: 'Application',
    metadata: {
      name: `${compiled.workloadName}-${compiled.environment}`,
      namespace: argocdNamespace,
      labels: {
        'app.kubernetes.io/managed-by': PR_NAMESPACE_METADATA.managedByLabel,
        'app.kubernetes.io/name': compiled.workloadName,
        'build-once-spa.io/channel': compiled.channel,
        'build-once-spa.io/environment': compiled.environment,
      },
    },
    spec: {
      project,
      source: {
        repoURL: options.repoUrl,
        targetRevision,
        path: basePath,
      },
      destination: {
        server: 'https://kubernetes.default.svc',
        namespace: compiled.namespace,
      },
      syncPolicy,
    },
  };
};
