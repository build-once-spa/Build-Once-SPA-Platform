import type { PackageManifestLike } from './types.ts';

const toStringRecord = (value: unknown): Record<string, string> | undefined => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(value)) {
    if (typeof v === 'string') out[k] = v;
  }
  return out;
};

const toUnknownRecord = (value: unknown): Record<string, unknown> | undefined => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) {
    out[k] = v;
  }
  return out;
};

/** Parses and validates a raw `package.json` string into a typed `PackageManifestLike`. */
export const parsePackageManifest = (raw: string): PackageManifestLike | null => {
  const parsed: unknown = JSON.parse(raw);
  const fields = toUnknownRecord(parsed);
  if (!fields) return null;

  const filesRaw = fields['files'];
  const pubRaw = toUnknownRecord(fields['publishConfig']);
  const exportsMap = toUnknownRecord(fields['exports']);
  const dependencies = toStringRecord(fields['dependencies']);
  const peerDependencies = toStringRecord(fields['peerDependencies']);

  return {
    ...(typeof fields['name'] === 'string' ? { name: fields['name'] } : {}),
    ...(typeof fields['version'] === 'string' ? { version: fields['version'] } : {}),
    ...(typeof fields['private'] === 'boolean' ? { private: fields['private'] } : {}),
    ...(typeof fields['main'] === 'string' ? { main: fields['main'] } : {}),
    ...(typeof fields['types'] === 'string' ? { types: fields['types'] } : {}),
    ...(exportsMap !== undefined ? { exports: exportsMap } : {}),
    ...(Array.isArray(filesRaw) ? { files: filesRaw.filter((f): f is string => typeof f === 'string') } : {}),
    ...(typeof fields['license'] === 'string' ? { license: fields['license'] } : {}),
    ...(dependencies !== undefined ? { dependencies } : {}),
    ...(peerDependencies !== undefined ? { peerDependencies } : {}),
    ...(pubRaw
      ? {
          publishConfig: {
            ...(typeof pubRaw['access'] === 'string' ? { access: pubRaw['access'] } : {}),
            ...(typeof pubRaw['registry'] === 'string' ? { registry: pubRaw['registry'] } : {}),
            ...(typeof pubRaw['tag'] === 'string' ? { tag: pubRaw['tag'] } : {}),
            ...(typeof pubRaw['provenance'] === 'boolean' ? { provenance: pubRaw['provenance'] } : {}),
          },
        }
      : {}),
  };
};
