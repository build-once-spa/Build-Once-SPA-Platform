import fs from 'node:fs/promises';
import path from 'node:path';

/** Stamped `version.json` artifact schema identifying a deployed SPA build at runtime. */
export interface VersionManifest {
  releaseId: string;
  commitSha: string;
  ref: string;
  builtAt: string;
  appName?: string;
}

/** Build metadata inputs validated and normalized before stamping `version.json`. */
export interface CreateManifestInput {
  commitSha: string;
  ref: string;
  releaseId?: string;
  appName?: string;
  builtAt?: string;
}

export const createVersionManifest = (
  input: CreateManifestInput,
): VersionManifest => {
  const commitSha = input.commitSha.trim();
  if (!commitSha || commitSha.length < 7) {
    throw new Error('commitSha must be at least 7 characters.');
  }

  const ref = input.ref.trim();
  if (!ref) {
    throw new Error('ref must be a non-empty branch or tag name.');
  }

  const shortSha = commitSha.slice(0, 8);
  const releaseId =
    input.releaseId && input.releaseId.trim().length > 0
      ? input.releaseId.trim()
      : `sha-${shortSha}`;

  const manifest: VersionManifest = {
    releaseId,
    commitSha,
    ref,
    builtAt: input.builtAt ?? new Date().toISOString(),
    ...(input.appName && input.appName.trim()
      ? { appName: input.appName.trim() }
      : {}),
  };

  return manifest;
};

const readManifestField = (raw: object, field: string): string => {
  const entry = Object.entries(raw).find(([key]) => key === field);
  const value = entry ? entry[1] : undefined;
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`version.json is missing required string field "${field}".`);
  }
  return value.trim();
};

export const validateVersionManifest = (raw: unknown): VersionManifest => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('version.json must be a JSON object.');
  }

  const releaseId = readManifestField(raw, 'releaseId');
  const commitSha = readManifestField(raw, 'commitSha');
  const ref = readManifestField(raw, 'ref');
  const builtAt = readManifestField(raw, 'builtAt');
  const appNameEntry = Object.entries(raw).find(([key]) => key === 'appName');
  const appNameVal = appNameEntry ? appNameEntry[1] : undefined;

  return {
    releaseId,
    commitSha,
    ref,
    builtAt,
    ...(typeof appNameVal === 'string' && appNameVal.trim()
      ? { appName: appNameVal.trim() }
      : {}),
  };
};

export const stampVersionManifest = async (
  distDir: string,
  input: CreateManifestInput,
): Promise<{ filePath: string; manifest: VersionManifest }> => {
  const manifest = createVersionManifest(input);
  await fs.mkdir(distDir, { recursive: true });
  const filePath = path.join(distDir, 'version.json');
  await fs.writeFile(filePath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  return { filePath, manifest };
};
