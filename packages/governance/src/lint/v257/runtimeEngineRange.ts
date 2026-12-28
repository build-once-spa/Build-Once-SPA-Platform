import fs from 'node:fs';

interface SemverTuple {
  readonly major: number;
  readonly minor: number;
  readonly patch: number;
}

/** Parsed manifest metadata needed for 3-class runtime engine checks. */
export interface ManifestEngineInfo {
  readonly pkg: Readonly<Record<string, unknown>>;
  readonly hasEngines: boolean;
  readonly nodeRange?: string;
  readonly devRuntimeVersion: string | null;
}

const UPPER_BOUND_RE = /(?:^|[\s|()])<=?|[\^~]|\.\s*[xX*]/;
const FLOOR_TOKEN_RE = /^(?:>=|>|=|\^|~)?\s*v?(\d+)(?:\.(\d+|x|X|\*))?(?:\.(\d+|x|X|\*))?/;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const findDevEnginesNodeVersion = (pkg: Readonly<Record<string, unknown>>): string | null => {
  const devEngines = isRecord(pkg['devEngines']) ? pkg['devEngines'] : null;
  const runtime = devEngines?.['runtime'];
  const entries = Array.isArray(runtime) ? runtime : isRecord(runtime) ? [runtime] : [];

  for (const entry of entries) {
    if (isRecord(entry) && entry['name'] === 'node' && typeof entry['version'] === 'string' && entry['version'].trim().length > 0) {
      return entry['version'].trim();
    }
  }

  return null;
};

/** Reads and extracts `engines.node` and `devEngines.runtime` metadata from a `package.json` file. */
export const readManifestEngineInfo = (filePath: string): ManifestEngineInfo | null => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
  if (!isRecord(parsed)) return null;

  const hasEngines = parsed['engines'] !== undefined;
  const engines = isRecord(parsed['engines']) ? parsed['engines'] : null;
  const rawNode = engines?.['node'];
  const nodeRange = typeof rawNode === 'string' ? rawNode.trim() : undefined;

  return {
    pkg: parsed,
    hasEngines,
    ...(nodeRange !== undefined ? { nodeRange } : {}),
    devRuntimeVersion: findDevEnginesNodeVersion(parsed),
  };
};

/** Returns true when a Node engine range includes upper-bound operators (`<`, `<=`, `^`, `~`, `.x`). */
export const hasUpperBoundOperator = (range: string): boolean => UPPER_BOUND_RE.test(range);

const parseFloorToken = (token: string): SemverTuple | null => {
  const match = FLOOR_TOKEN_RE.exec(token.trim());
  if (!match) return null;

  const major = Number(match[1]);
  const minorRaw = match[2];
  const patchRaw = match[3];
  const minor = minorRaw && /^\d+$/.test(minorRaw) ? Number(minorRaw) : 0;
  const patch = patchRaw && /^\d+$/.test(patchRaw) ? Number(patchRaw) : 0;
  if (!Number.isInteger(major) || !Number.isInteger(minor) || !Number.isInteger(patch)) return null;

  return { major, minor, patch };
};

/** Extracts lower-bound semver floor tuples from an `engines.node` range, skipping `<`/`<=` upper bounds. */
export const extractFloorVersions = (range: string): readonly SemverTuple[] | null => {
  const trimmed = range.trim();
  if (trimmed.length === 0) return null;

  const tokens = trimmed.split(/(?:\|\||\s+)+/).map((part) => part.trim()).filter((part) => part.length > 0);
  if (tokens.length === 0) return null;

  const floors: SemverTuple[] = [];
  for (const token of tokens) {
    if (token.startsWith('<')) continue;
    const parsed = parseFloorToken(token);
    if (!parsed) return null;
    floors.push(parsed);
  }

  return floors.length > 0 ? floors : null;
};

/** Compares two semver tuples (`< 0` if `a < b`, `0` if equal, `> 0` if `a > b`). */
export const compareSemver = (a: SemverTuple, b: SemverTuple): number => {
  if (a.major !== b.major) return a.major - b.major;
  if (a.minor !== b.minor) return a.minor - b.minor;
  return a.patch - b.patch;
};
