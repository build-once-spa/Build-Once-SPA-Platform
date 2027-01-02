import type { ResolvedWorkloadOverlay } from '../channelOverlay.ts';
import { toCanonicalYaml } from '../compiler/canonicalSerialize.ts';
import { compileK8sManifests } from '../compiler/compileManifests.ts';
import type { K8sManifestObject } from '../compiler/types.ts';
import type { WorkloadSpec } from '../types.ts';
import { WORKLOAD_ERROR_CODE } from '../workloadErrorCode.ts';
import { isNonEmptyString } from '../validatePrimitives.ts';
import { WorkloadSpecError } from '../workloadSchema.ts';
import { buildArgoCdApplication } from './argocdEmitter.ts';
import { buildFluxKustomization } from './fluxEmitter.ts';
import {
  GITOPS_PROVIDER,
  GITOPS_SYNC_MODE,
  isGitOpsProvider,
  isGitOpsSyncMode,
} from './gitopsValidation.ts';
import type {
  GitOpsBundle,
  GitOpsBundleFile,
  GitOpsBundleOptions,
  GitOpsSyncMode,
} from './types.ts';

const sanitizePathSegment = (value: string): string =>
  value.trim().replace(/^\/+|\/+$/g, '').replace(/[^a-zA-Z0-9._/-]/g, '-');

const formatManifestFilename = (index: number, resource: K8sManifestObject): string => {
  const padded = String(index + 1).padStart(2, '0');
  const kind = resource.kind.toLowerCase();
  const name = resource.metadata.name.toLowerCase();

  return `manifests/${padded}-${kind}-${name}.yaml`;
};

const buildKustomizeConfigManifest = (
  namespace: string,
  manifestPaths: readonly string[],
): K8sManifestObject => ({
  apiVersion: 'kustomize.config.k8s.io/v1beta1',
  kind: 'Kustomization',
  metadata: { name: 'workload-bundle' },
  namespace,
  resources: [...manifestPaths],
});

const validateGitOpsOptions = (options: GitOpsBundleOptions): GitOpsSyncMode => {
  if (!isGitOpsProvider(options.provider)) {
    throw new WorkloadSpecError(WORKLOAD_ERROR_CODE.INVALID_SCHEMA, 'GitOps provider must be "argocd" or "flux".', [
      {
        code: WORKLOAD_ERROR_CODE.INVALID_SCHEMA,
        path: 'gitops.provider',
        message: 'Expected "argocd" or "flux".',
      },
    ]);
  }

  if (!isNonEmptyString(options.repoUrl)) {
    throw new WorkloadSpecError(WORKLOAD_ERROR_CODE.INVALID_SCHEMA, 'GitOps repoUrl must be a non-empty string.', [
      {
        code: WORKLOAD_ERROR_CODE.INVALID_SCHEMA,
        path: 'gitops.repoUrl',
        message: 'repoUrl is required.',
      },
    ]);
  }

  const syncMode = options.syncMode ?? GITOPS_SYNC_MODE.AUTOMATED;
  if (!isGitOpsSyncMode(syncMode)) {
    throw new WorkloadSpecError(WORKLOAD_ERROR_CODE.INVALID_SCHEMA, 'GitOps syncMode must be "automated" or "manual".', [
      {
        code: WORKLOAD_ERROR_CODE.INVALID_SCHEMA,
        path: 'gitops.syncMode',
        message: 'Expected "automated" or "manual".',
      },
    ]);
  }

  return syncMode;
};

/**
 * Emits a deterministic GitOps bundle (`Application` for Argo CD or `Kustomization` for Flux v2)
 * paired with a Kustomize `kustomization.yaml` and sorted compiled L3 manifests.
 */
export const emitGitOpsBundle = (
  input: WorkloadSpec | ResolvedWorkloadOverlay,
  options: GitOpsBundleOptions,
): GitOpsBundle => {
  const syncMode = validateGitOpsOptions(options);
  const compiled = compileK8sManifests(input, options.compileOptions);

  const rawBasePath = options.basePath ?? `apps/${compiled.workloadName}/${compiled.environment}`;
  const basePath = sanitizePathSegment(rawBasePath);
  if (!basePath) {
    throw new WorkloadSpecError(WORKLOAD_ERROR_CODE.INVALID_SCHEMA, 'GitOps basePath must resolve to a non-empty relative path.', [
      {
        code: WORKLOAD_ERROR_CODE.INVALID_SCHEMA,
        path: 'gitops.basePath',
        message: 'basePath cannot be empty.',
      },
    ]);
  }

  const manifestFiles: GitOpsBundleFile[] = [];
  const kustomizeResources: string[] = [];

  for (let i = 0; i < compiled.resources.length; i += 1) {
    const resource = compiled.resources[i];
    if (!resource) continue;

    const relPath = formatManifestFilename(i, resource);
    kustomizeResources.push(relPath);
    manifestFiles.push({ path: `${basePath}/${relPath}`, content: toCanonicalYaml(resource) });
  }

  const kustomizationManifest = buildKustomizeConfigManifest(compiled.namespace, kustomizeResources);
  const rootManifest =
    options.provider === GITOPS_PROVIDER.ARGOCD
      ? buildArgoCdApplication(compiled, basePath, syncMode, options)
      : buildFluxKustomization(compiled, basePath, syncMode, options);

  const rootFilePath = options.provider === GITOPS_PROVIDER.ARGOCD ? 'argocd/application.yaml' : 'flux/kustomization.yaml';
  const files: GitOpsBundleFile[] = [
    { path: rootFilePath, content: toCanonicalYaml(rootManifest) },
    { path: `${basePath}/kustomization.yaml`, content: toCanonicalYaml(kustomizationManifest) },
    ...manifestFiles,
  ].sort((a, b) => a.path.localeCompare(b.path));

  return {
    provider: options.provider,
    workloadName: compiled.workloadName,
    namespace: compiled.namespace,
    channel: compiled.channel,
    environment: compiled.environment,
    basePath,
    rootManifest,
    kustomizationManifest,
    resources: compiled.resources,
    files,
  };
};
