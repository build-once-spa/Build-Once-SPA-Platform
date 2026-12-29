import fs from 'node:fs';
import path from 'node:path';

/** Read-only string-keyed map normalized from a decoded JSON object. */
export type JsonMap = ReadonlyMap<string, unknown>;

/** Converts an unknown value to a read-only `Map` when it is a plain JSON object. */
export const toObjectMap = (value: unknown): JsonMap | null => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  return new Map(Object.entries(value));
};

/** Reads and parses a JSON file into a read-only `Map`, returning `null` if unreadable or invalid. */
export const readJsonMap = (filePath: string): JsonMap | null => {
  try {
    return toObjectMap(JSON.parse(fs.readFileSync(filePath, 'utf8')));
  } catch {
    return null;
  }
};

/** Resolves the first matching string path from an exports/imports condition map or literal string. */
export const pickTargetString = (entry: unknown): string | null => {
  if (typeof entry === 'string') return entry;
  const map = toObjectMap(entry);
  if (!map) return null;

  for (const key of ['@openclient/source', 'import', 'default', 'node', 'types']) {
    const hit = pickTargetString(map.get(key));
    if (hit) return hit;
  }

  return null;
};

/** Probes TypeScript source candidates for a resolved relative or compiled `dist/*.js` target path. */
export const resolveFileCandidate = (baseDir: string, relOrAbs: string): string | null => {
  const normalized = path.isAbsolute(relOrAbs) ? relOrAbs : path.resolve(baseDir, relOrAbs);
  const probes = [normalized, `${normalized}.ts`, path.join(normalized, 'index.ts')];

  if (normalized.includes(`${path.sep}dist${path.sep}`) || normalized.endsWith('.js') || normalized.endsWith('.mjs')) {
    const asSrc = normalized.replace(/\/dist\//g, '/src/').replace(/\\dist\\/g, '\\src\\').replace(/\.(?:m?js)$/, '.ts');
    probes.push(asSrc, normalized.replace(/\.(?:m?js)$/, '.ts'));
  }

  for (const candidate of probes) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return path.resolve(candidate);
  }

  return null;
};
