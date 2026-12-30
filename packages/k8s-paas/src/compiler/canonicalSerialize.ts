import { isPlainRecord } from '../validatePrimitives.ts';

const YAML_UNSAFE_RE = /^$|^\s|\s$|[:#{}[\],&*!|>'"%@`?]|^(?:true|false|null|yes|no|on|off|~)$/i;
const NUMERIC_STRING_RE = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;

const compareKeys = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** Recursively sorts object keys lexicographically on a plain record. */
const canonicalizeRecord = (record: Readonly<Record<string, unknown>>): Record<string, unknown> => {
  const sorted: Record<string, unknown> = {};

  for (const key of Object.keys(record).sort(compareKeys)) {
    const entry = record[key];
    if (entry !== undefined) {
      sorted[key] = canonicalizeValue(entry);
    }
  }

  return sorted;
};

/** Recursively sorts object keys lexicographically and strips `undefined` properties. */
export const canonicalizeValue = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value.map((item) => canonicalizeValue(item));
  }

  if (isPlainRecord(value)) {
    return canonicalizeRecord(value);
  }

  return value;
};

const formatYamlScalar = (value: unknown): string => {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'boolean' || typeof value === 'number') return String(value);

  const text = typeof value === 'string' ? value : String(value);
  if (YAML_UNSAFE_RE.test(text) || NUMERIC_STRING_RE.test(text) || text.includes('\n')) {
    return JSON.stringify(text);
  }

  return text;
};

const emitArrayItem = (item: unknown, indent: number, lines: string[]): void => {
  const pad = ' '.repeat(indent);

  if (!isPlainRecord(item)) {
    if (Array.isArray(item)) {
      lines.push(`${pad}-`);
      emitYamlLines(item, indent + 2, lines);
      return;
    }
    lines.push(`${pad}- ${formatYamlScalar(item)}`);
    return;
  }

  const keys = Object.keys(item).sort(compareKeys);
  const [firstKey, ...restKeys] = keys;
  if (firstKey === undefined) {
    lines.push(`${pad}- {}`);
    return;
  }

  const firstVal = item[firstKey];
  if (isPlainRecord(firstVal) || Array.isArray(firstVal)) {
    lines.push(`${pad}- ${firstKey}:`);
    emitYamlLines(firstVal, indent + 4, lines);
  } else {
    lines.push(`${pad}- ${firstKey}: ${formatYamlScalar(firstVal)}`);
  }

  for (const key of restKeys) {
    emitObjectEntry(key, item[key], indent + 2, lines);
  }
};

const emitObjectEntry = (key: string, val: unknown, indent: number, lines: string[]): void => {
  const pad = ' '.repeat(indent);
  if (val === undefined) return;

  if (isPlainRecord(val)) {
    if (Object.keys(val).length === 0) {
      lines.push(`${pad}${key}: {}`);
      return;
    }
    lines.push(`${pad}${key}:`);
    emitYamlLines(val, indent + 2, lines);
    return;
  }

  if (Array.isArray(val)) {
    if (val.length === 0) {
      lines.push(`${pad}${key}: []`);
      return;
    }
    lines.push(`${pad}${key}:`);
    emitYamlLines(val, indent + 2, lines);
    return;
  }

  lines.push(`${pad}${key}: ${formatYamlScalar(val)}`);
};

const emitYamlLines = (value: unknown, indent: number, lines: string[]): void => {
  const pad = ' '.repeat(indent);

  if (Array.isArray(value)) {
    if (value.length === 0) {
      lines.push(`${pad}[]`);
      return;
    }
    for (const item of value) {
      emitArrayItem(item, indent, lines);
    }
    return;
  }

  if (isPlainRecord(value)) {
    const keys = Object.keys(value).sort(compareKeys);
    if (keys.length === 0) {
      lines.push(`${pad}{}`);
      return;
    }
    for (const key of keys) {
      emitObjectEntry(key, value[key], indent, lines);
    }
  }
};

/** Serializes a canonicalized value to deterministic, pretty-printed JSON. */
export const toCanonicalJson = (value: unknown): string => {
  return `${JSON.stringify(canonicalizeValue(value), null, 2)}\n`;
};

/** Serializes a canonicalized record to deterministic YAML. */
export const toCanonicalYaml = (value: unknown): string => {
  const canonical = canonicalizeValue(value);
  const lines: string[] = [];
  emitYamlLines(canonical, 0, lines);
  return `${lines.join('\n')}\n`;
};

/** Serializes an ordered array of Kubernetes manifests into a deterministic multi-document YAML bundle. */
export const serializeManifestBundleYaml = (resources: readonly Record<string, unknown>[]): string => {
  return resources.map((resource) => `---\n${toCanonicalYaml(resource)}`).join('');
};
