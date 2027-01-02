import { PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';
import { PIN_COMMENT } from '#context/contextRender.ts';

/** Normalizes a semver range by trimming whitespace and leading `^` or `~`. */
export const normalizeSemverRange = (raw: string): string => raw.trim().replace(/^[~^]/, '');

const readRecordProp = (record: unknown, key: string): unknown => {
  if (!record || typeof record !== 'object' || Array.isArray(record)) return undefined;
  return Object.getOwnPropertyDescriptor(record, key)?.value;
};

const readStringProp = (record: unknown, key: string): string | null => {
  const val = readRecordProp(record, key);
  return typeof val === 'string' && val.trim().length > 0 ? val.trim() : null;
};

/** Reads target name and governance package version from `<rootDir>/package.json`. */
export const readPackageGovernanceInfo = (
  rootDir: string,
  govPkgName: string,
): { readonly targetName: string; readonly governanceVersion: string | null } => {
  const fallbackName = path.basename(rootDir);
  const pkgPath = path.join(rootDir, PACKAGE_MANIFEST_FILENAME);
  if (!fs.existsSync(pkgPath)) return { targetName: fallbackName, governanceVersion: null };

  const parsed: unknown = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  const targetName = readStringProp(parsed, 'name') ?? fallbackName;

  if (targetName === govPkgName) {
    const selfVersion = readStringProp(parsed, 'version');
    if (selfVersion) return { targetName, governanceVersion: normalizeSemverRange(selfVersion) };
  }

  const rawDep =
    readStringProp(readRecordProp(parsed, 'dependencies'), govPkgName) ??
    readStringProp(readRecordProp(parsed, 'devDependencies'), govPkgName) ??
    readStringProp(readRecordProp(parsed, 'peerDependencies'), govPkgName);

  return {
    targetName,
    governanceVersion: rawDep ? normalizeSemverRange(rawDep) : null,
  };
};

/** Reads `rfc-pin: manifest=...` markers from context files in `<rootDir>`. */
export const readTargetRfcPins = (rootDir: string, contextFiles: readonly string[]): Record<string, string> => {
  const pins: Record<string, string> = {};

  for (const relFile of contextFiles) {
    const absPath = path.join(rootDir, relFile);
    if (!fs.existsSync(absPath)) continue;

    const match = fs.readFileSync(absPath, 'utf8').match(PIN_COMMENT);
    if (match?.[1]) pins[relFile] = match[1].trim();
  }

  return pins;
};

/** Returns the most frequent value (or first on ties) from a non-empty list. */
export const pickMajorityOrFirst = (values: readonly string[]): string | null => {
  if (values.length === 0) return null;

  const counts = new Map<string, number>();
  for (const val of values) counts.set(val, (counts.get(val) ?? 0) + 1);

  let best: string | null = null;
  let bestCount = -1;

  for (const [val, count] of counts.entries()) {
    if (count > bestCount) {
      best = val;
      bestCount = count;
    }
  }

  return best;
};
