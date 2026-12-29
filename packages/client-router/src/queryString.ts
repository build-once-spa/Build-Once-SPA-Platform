import type { QueryUpdates } from './types.ts';

const decodeQueryComponent = (raw: string): string => {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
};

const encodeQueryComponent = (raw: string): string => {
  return encodeURIComponent(raw);
};

/** Parses a query string (with or without leading `?`) into a last-write-wins string map. */
export const parseQuery = (search: string | null | undefined): Record<string, string> => {
  const out: Record<string, string> = {};
  if (!search) return out;

  const trimmed = search.startsWith('?') ? search.slice(1) : search;
  if (!trimmed) return out;

  for (const pair of trimmed.split('&')) {
    if (!pair) continue;

    const equals = pair.indexOf('=');
    const rawKey = equals === -1 ? pair : pair.slice(0, equals);
    const rawValue = equals === -1 ? '' : pair.slice(equals + 1);
    const key = decodeQueryComponent(rawKey.replace(/\+/g, ' '));
    const value = decodeQueryComponent(rawValue.replace(/\+/g, ' '));
    out[key] = value;
  }

  return out;
};

/** Serializes query params into an encoded string without a leading `?`, skipping nullish values. */
export const serializeQuery = (params: QueryUpdates): string => {
  const chunks: string[] = [];

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue;

    const encodedKey = encodeQueryComponent(key);
    const encodedValue = encodeQueryComponent(String(value));
    chunks.push(`${encodedKey}=${encodedValue}`);
  }

  return chunks.join('&');
};

/** Applies set/delete updates to an existing query string and returns it with a leading `?` or `''`. */
export const updateQueryString = (
  search: string | null | undefined,
  updates: QueryUpdates,
): string => {
  const merged: Record<string, string> = parseQuery(search);

  for (const [key, value] of Object.entries(updates)) {
    if (value === undefined || value === null) {
      delete merged[key];
      continue;
    }

    merged[key] = String(value);
  }

  const serialized = serializeQuery(merged);
  return serialized ? `?${serialized}` : '';
};

/** Compares two query maps independent of key insertion order. */
export const queriesEqual = (
  left: Readonly<Record<string, string>>,
  right: Readonly<Record<string, string>>,
): boolean => {
  const leftKeys = Object.keys(left);
  const rightKeys = Object.keys(right);
  if (leftKeys.length !== rightKeys.length) return false;

  for (const key of leftKeys) {
    if (!Object.prototype.hasOwnProperty.call(right, key)) return false;
    if (left[key] !== right[key]) return false;
  }

  return true;
};
