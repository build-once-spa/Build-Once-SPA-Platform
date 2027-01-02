import type { K8sManifestObject } from '../compiler/types.ts';
import { isPlainRecord } from '../validatePrimitives.ts';
import { K8S_SSA_APPLY_STATUS } from './ssaEnums.ts';
import type {
  K8sSsaApplyOutcome,
  K8sSsaApplyRequest,
  K8sSsaClient,
  K8sSsaConflict,
} from './types.ts';

interface StoredObjectEntry {
  resource: K8sManifestObject;
  fieldOwners: Map<string, string>;
  version: number;
}

const resourceKey = (resource: K8sManifestObject): string =>
  `${resource.apiVersion}/${resource.kind}/${resource.metadata.namespace ?? '_cluster'}/${resource.metadata.name}`;

const flattenFields = (value: unknown, prefix = ''): Map<string, string> => {
  const out = new Map<string, string>();
  if (isPlainRecord(value)) {
    for (const key of Object.keys(value).sort()) {
      const nextPrefix = prefix ? `${prefix}.${key}` : key;
      for (const [k, v] of flattenFields(value[key], nextPrefix)) out.set(k, v);
    }
    return out;
  }
  out.set(prefix || '$', JSON.stringify(value));
  return out;
};

/**
 * Creates a deterministic in-memory `K8sSsaClient` for unit tests and offline dry-run verification.
 * Tracks field-level ownership per resource and detects SSA conflicts when `force` is false.
 */
export const createInMemorySsaClient = (
  initialEntries: readonly { readonly resource: K8sManifestObject; readonly manager: string }[] = [],
): K8sSsaClient & { readonly snapshot: () => readonly K8sManifestObject[] } => {
  const store = new Map<string, StoredObjectEntry>();

  for (const entry of initialEntries) {
    const owners = new Map<string, string>();
    for (const field of flattenFields(entry.resource).keys()) {
      if (field !== 'apiVersion' && field !== 'kind') owners.set(field, entry.manager);
    }
    store.set(resourceKey(entry.resource), {
      resource: entry.resource,
      fieldOwners: owners,
      version: 1,
    });
  }

  return {
    snapshot: () => [...store.values()].map((entry) => entry.resource),
    async apply(request: K8sSsaApplyRequest): Promise<K8sSsaApplyOutcome> {
      const key = resourceKey(request.resource);
      const existing = store.get(key);
      const incomingFields = flattenFields(request.resource);

      if (!existing) {
        if (!request.dryRun) {
          const owners = new Map<string, string>();
          for (const field of incomingFields.keys()) {
            if (field !== 'apiVersion' && field !== 'kind') owners.set(field, request.fieldManager);
          }
          store.set(key, { resource: request.resource, fieldOwners: owners, version: 1 });
        }
        return { status: K8S_SSA_APPLY_STATUS.APPLIED, resourceVersion: '1', generation: 1 };
      }

      const existingFields = flattenFields(existing.resource);
      const conflicts: K8sSsaConflict[] = [];
      let changed = false;

      for (const [field, serialized] of incomingFields.entries()) {
        if (field === 'apiVersion' || field === 'kind') continue;
        const prevSerialized = existingFields.get(field);
        const owner = existing.fieldOwners.get(field);
        if (prevSerialized !== serialized) changed = true;

        if (owner && owner !== request.fieldManager && prevSerialized !== serialized && !request.force) {
          conflicts.push({
            kind: request.resource.kind,
            name: request.resource.metadata.name,
            ...(request.resource.metadata.namespace ? { namespace: request.resource.metadata.namespace } : {}),
            field,
            currentManager: owner,
            message: `Apply failed with 1 conflict: conflict with "${owner}" using ${request.resource.apiVersion}: .${field}`,
          });
        }
      }

      if (conflicts.length > 0) {
        return {
          status: K8S_SSA_APPLY_STATUS.CONFLICT,
          conflicts,
          message: `${conflicts.length} SSA field conflict(s) detected.`,
        };
      }

      if (!changed) {
        return {
          status: K8S_SSA_APPLY_STATUS.UNCHANGED,
          resourceVersion: String(existing.version),
          generation: existing.version,
        };
      }

      const nextVersion = existing.version + 1;
      if (!request.dryRun) {
        const nextOwners = new Map(existing.fieldOwners);
        for (const field of incomingFields.keys()) {
          if (field !== 'apiVersion' && field !== 'kind') nextOwners.set(field, request.fieldManager);
        }
        store.set(key, {
          resource: request.resource,
          fieldOwners: nextOwners,
          version: nextVersion,
        });
      }
      return {
        status: K8S_SSA_APPLY_STATUS.APPLIED,
        resourceVersion: String(nextVersion),
        generation: nextVersion,
      };
    },
  };
};
