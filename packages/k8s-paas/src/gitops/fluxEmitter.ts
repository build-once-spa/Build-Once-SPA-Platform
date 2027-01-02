import type { CompiledK8sManifests, K8sManifestObject } from '../compiler/types.ts';
import { PR_NAMESPACE_METADATA } from '../preview/prNamespace.ts';
import { GITOPS_SYNC_MODE } from './gitopsValidation.ts';
import type { GitOpsBundleOptions, GitOpsSyncMode } from './types.ts';

/** Builds a Flux v2 `kustomize.toolkit.fluxcd.io/v1` `Kustomization` manifest targeting the compiled Kustomize path. */
export const buildFluxKustomization = (
  compiled: CompiledK8sManifests,
  basePath: string,
  syncMode: GitOpsSyncMode,
  options: GitOpsBundleOptions,
): K8sManifestObject => {
  const fluxNamespace = options.fluxNamespace ?? 'flux-system';
  const sourceName = options.fluxSourceName ?? 'platform-git';
  const interval = options.fluxInterval ?? '5m';
  const prune = options.prune ?? true;

  return {
    apiVersion: 'kustomize.toolkit.fluxcd.io/v1',
    kind: 'Kustomization',
    metadata: {
      name: `${compiled.workloadName}-${compiled.environment}`,
      namespace: fluxNamespace,
      labels: {
        'app.kubernetes.io/managed-by': PR_NAMESPACE_METADATA.managedByLabel,
        'app.kubernetes.io/name': compiled.workloadName,
        'build-once-spa.io/channel': compiled.channel,
        'build-once-spa.io/environment': compiled.environment,
      },
    },
    spec: {
      interval,
      path: `./${basePath}`,
      prune,
      sourceRef: {
        kind: 'GitRepository',
        name: sourceName,
        namespace: fluxNamespace,
      },
      targetNamespace: compiled.namespace,
      wait: true,
      ...(syncMode === GITOPS_SYNC_MODE.MANUAL ? { suspend: true } : {}),
    },
  };
};
