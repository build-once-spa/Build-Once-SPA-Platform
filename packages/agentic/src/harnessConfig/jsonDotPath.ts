import type { JsonConfigObject, ReadonlyJsonConfigObject } from './types.ts';

const FORBIDDEN_DOT_SEGMENTS: ReadonlySet<string> = new Set([
  '__proto__',
  'constructor',
  'prototype',
]);

/** Type guard checking whether `value` is a non-null, non-array plain JSON record. */
export const isPlainJsonRecord = (value: unknown): value is JsonConfigObject => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

/** Splits and validates a dot-separated JSON path against empty or prototype-polluting segments. */
export const parseDotPath = (dotPath: string): readonly string[] => {
  const trimmed = dotPath.trim();
  if (trimmed.length === 0) {
    throw new Error('Config key path must be a non-empty dot-separated string.');
  }

  const segments = trimmed.split('.');
  for (const seg of segments) {
    if (seg.length === 0) {
      throw new Error(`Invalid empty segment in config key path "${dotPath}".`);
    }
    if (FORBIDDEN_DOT_SEGMENTS.has(seg)) {
      throw new Error(`Forbidden prototype-pollution segment "${seg}" in config key path "${dotPath}".`);
    }
  }

  return segments;
};

const getOwnProperty = (record: ReadonlyJsonConfigObject, key: string): unknown => {
  if (!Object.prototype.hasOwnProperty.call(record, key)) return undefined;
  return Object.getOwnPropertyDescriptor(record, key)?.value;
};

/** Reads a nested value at `dotPath` without traversing prototypes; returns `undefined` if absent. */
export const readDotPath = (obj: unknown, dotPath: string): unknown => {
  const segments = parseDotPath(dotPath);
  let cursor: unknown = obj;

  for (const seg of segments) {
    if (!isPlainJsonRecord(cursor) || !Object.prototype.hasOwnProperty.call(cursor, seg)) {
      return undefined;
    }
    cursor = getOwnProperty(cursor, seg);
  }

  return cursor;
};

const clonePlainWithoutForbidden = (record: ReadonlyJsonConfigObject): JsonConfigObject => {
  const out: JsonConfigObject = {};
  for (const [k, v] of Object.entries(record)) {
    if (FORBIDDEN_DOT_SEGMENTS.has(k)) continue;
    Object.defineProperty(out, k, {
      value: v,
      enumerable: true,
      writable: true,
      configurable: true,
    });
  }
  return out;
};

/** Returns a shallow-cloned object with `dotPath` set to `value`, preserving sibling keys safely. */
export const writeDotPath = (
  obj: ReadonlyJsonConfigObject,
  dotPath: string,
  value: unknown,
): JsonConfigObject => {
  const segments = parseDotPath(dotPath);

  const assignAt = (node: unknown, idx: number): JsonConfigObject => {
    const base = isPlainJsonRecord(node) ? clonePlainWithoutForbidden(node) : {};
    const seg = segments[idx];
    if (seg === undefined) return base;

    const nextVal = idx === segments.length - 1 ? value : assignAt(getOwnProperty(base, seg), idx + 1);
    Object.defineProperty(base, seg, {
      value: nextVal,
      enumerable: true,
      writable: true,
      configurable: true,
    });
    return base;
  };

  return assignAt(obj, 0);
};

/** Flattens nested plain-object keys into sorted dot-separated paths while skipping prototype keys. */
export const flattenConfigKeys = (obj: ReadonlyJsonConfigObject, prefix = ''): readonly string[] => {
  const keys: string[] = [];

  for (const [key, val] of Object.entries(obj)) {
    if (FORBIDDEN_DOT_SEGMENTS.has(key)) continue;
    const nextPath = prefix.length > 0 ? `${prefix}.${key}` : key;
    if (isPlainJsonRecord(val)) {
      const nested = flattenConfigKeys(val, nextPath);
      if (nested.length === 0) keys.push(nextPath);
      else keys.push(...nested);
    } else {
      keys.push(nextPath);
    }
  }

  return keys.sort();
};
