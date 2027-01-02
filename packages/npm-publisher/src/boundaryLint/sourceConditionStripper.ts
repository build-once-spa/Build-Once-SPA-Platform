import fs from 'node:fs/promises';
import path from 'node:path';
import { PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
import type { StagedManifestHandle } from './types.ts';

/** Condition key stripped from `exports` / `imports` when staging packages for npm publish. */
export const SOURCE_CONDITION_KEY = '@openclient/source';

const isPlainRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

const stripConditionRecursive = (value: unknown, conditionKey: string): { next: unknown; changed: boolean } => {
  if (Array.isArray(value)) {
    let changed = false;
    const next = value.map((item) => {
      const res = stripConditionRecursive(item, conditionKey);
      if (res.changed) changed = true;
      return res.next;
    });
    return { next, changed };
  }

  if (!isPlainRecord(value)) return { next: value, changed: false };

  let changed = false;
  const out: Record<string, unknown> = {};

  for (const [key, child] of Object.entries(value)) {
    if (key === conditionKey) {
      changed = true;
      continue;
    }

    const res = stripConditionRecursive(child, conditionKey);
    if (res.changed) changed = true;
    out[key] = res.next;
  }
  return { next: out, changed };
};

/** Removes `@openclient/source` condition entries from `exports` and `imports` of a raw JSON manifest string. */
export const stripSourceConditionFromManifest = (rawJson: string): { strippedJson: string; changed: boolean } => {
  const parsed: unknown = JSON.parse(rawJson);
  if (!isPlainRecord(parsed)) return { strippedJson: rawJson, changed: false };

  let changed = false;
  const nextManifest: Record<string, unknown> = { ...parsed };

  for (const field of ['exports', 'imports'] as const) {
    if (nextManifest[field] !== undefined) {
      const res = stripConditionRecursive(nextManifest[field], SOURCE_CONDITION_KEY);
      if (res.changed) {
        changed = true;
        nextManifest[field] = res.next;
      }
    }
  }

  if (!changed) return { strippedJson: rawJson, changed: false };
  const trailingNewline = rawJson.endsWith('\n') ? '\n' : '';
  return { strippedJson: `${JSON.stringify(nextManifest, null, 2)}${trailingNewline}`, changed: true };
};

/**
 * Strips `@openclient/source` from `<pkgDir>/package.json` during publish staging (and optionally
 * overrides `version` with `effectiveVersion` for prerelease channels), returning a handle
 * whose `restore()` writes back the exact original file bytes in `finally`.
 */
export const stageManifestWithoutSourceCondition = async (
  pkgDir: string,
  effectiveVersion?: string,
): Promise<StagedManifestHandle> => {
  const manifestPath = path.join(pkgDir, PACKAGE_MANIFEST_FILENAME);
  let originalBytes: Buffer;
  try {
    originalBytes = await fs.readFile(manifestPath);
  } catch {
    return { manifestPath, modified: false, restore: async () => undefined };
  }

  const rawText = originalBytes.toString('utf8');
  const { strippedJson, changed } = stripSourceConditionFromManifest(rawText);
  let nextJson = strippedJson;
  let versionChanged = false;

  if (effectiveVersion) {
    const parsed: unknown = JSON.parse(nextJson);
    if (isPlainRecord(parsed) && parsed['version'] !== effectiveVersion) {
      const trailingNewline = rawText.endsWith('\n') ? '\n' : '';
      nextJson = `${JSON.stringify({ ...parsed, version: effectiveVersion }, null, 2)}${trailingNewline}`;
      versionChanged = true;
    }
  }

  if (!changed && !versionChanged) {
    return { manifestPath, modified: false, restore: async () => undefined };
  }

  await fs.writeFile(manifestPath, nextJson, 'utf8');
  let restored = false;
  return {
    manifestPath,
    modified: true,
    async restore(): Promise<void> {
      if (restored) return;
      restored = true;
      await fs.writeFile(manifestPath, originalBytes);
    },
  };
};
