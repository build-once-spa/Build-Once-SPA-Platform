import type { ApiMemberSnapshot, ApiParameterSnapshot } from './types.ts';

/** Normalizes whitespace outside string literals into single spaces for deterministic signatures. */
export const normalizeDeclText = (input: string): string =>
  input.replace(/\s+/g, ' ').replace(/\s*([,;:])\s*/g, '$1 ').trim();

/** Deterministic ASCII comparator for sorting symbols, members, and diff entries. */
export const compareAscii = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** Splits a string on top-level delimiter characters outside nested brackets, parens, or braces. */
export const splitTopLevel = (input: string, delimiter: string): string[] => {
  const parts: string[] = [];
  let depth = 0;
  let inQuote: string | null = null;
  let start = 0;

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i] ?? '';

    if (inQuote) {
      if (ch === inQuote && input[i - 1] !== '\\') inQuote = null;
      continue;
    }

    if (ch === "'" || ch === '"' || ch === '`') {
      inQuote = ch;
      continue;
    }

    if (ch === '(' || ch === '<' || ch === '[' || ch === '{') depth += 1;
    else if (ch === ')' || ch === '>' || ch === ']' || ch === '}') depth = Math.max(0, depth - 1);
    else if (depth === 0 && ch === delimiter) {
      const slice = input.slice(start, i).trim();
      if (slice.length > 0) parts.push(slice);
      start = i + 1;
    }
  }

  const tail = input.slice(start).trim();
  if (tail.length > 0) parts.push(tail);

  return parts;
};

/** Finds the matching closing delimiter index for an opening `(` or `{` at `openIdx`. */
export const findMatchingDelimiter = (input: string, openIdx: number, open: string, close: string): number => {
  let depth = 0;
  let inQuote: string | null = null;

  for (let i = openIdx; i < input.length; i += 1) {
    const ch = input[i] ?? '';

    if (inQuote) {
      if (ch === inQuote && input[i - 1] !== '\\') inQuote = null;
      continue;
    }

    if (ch === "'" || ch === '"' || ch === '`') inQuote = ch;
    else if (ch === open) depth += 1;
    else if (ch === close) {
      depth -= 1;
      if (depth === 0) return i;
    }
  }

  return -1;
};

/** Parses a parameter list string (inside `(...)`) into normalized parameter snapshots. */
export const parseParameters = (rawParams: string): ReadonlyArray<ApiParameterSnapshot> => {
  if (rawParams.trim().length === 0) return [];

  return splitTopLevel(rawParams, ',').map((token) => {
    const rest = token.startsWith('...');
    const cleaned = rest ? token.slice(3).trim() : token.trim();
    const colonIdx = cleaned.indexOf(':');
    const rawName = colonIdx >= 0 ? cleaned.slice(0, colonIdx).trim() : cleaned;
    const rawType = colonIdx >= 0 ? cleaned.slice(colonIdx + 1).trim() : 'unknown';

    const optional = rawName.endsWith('?') || rest;
    const name = rawName.endsWith('?') ? rawName.slice(0, -1).trim() : rawName;

    return {
      name,
      optional,
      rest,
      type: normalizeDeclText(rawType),
    };
  });
};

/** Parses interface, class, or object-type body members into sorted member snapshots. */
export const parseObjectMembers = (body: string): ReadonlyArray<ApiMemberSnapshot> => {
  const members: ApiMemberSnapshot[] = [];
  const entries = splitTopLevel(body.replace(/\n/g, ';'), ';');

  for (const raw of entries) {
    const line = raw.replace(/^(public|protected|private)\s+/, '').trim();
    if (!line || line.startsWith('//') || line.startsWith('/*')) continue;

    const readonly = line.startsWith('readonly ');
    const afterReadonly = readonly ? line.slice('readonly '.length).trim() : line;
    const methodMatch = /^([A-Za-z_$][\w$]*)(\??)\s*(\([^)]*\)\s*:\s*.+)$/.exec(afterReadonly);

    if (methodMatch) {
      members.push({
        name: methodMatch[1] ?? '',
        optional: methodMatch[2] === '?',
        readonly,
        type: normalizeDeclText(methodMatch[3] ?? 'unknown'),
      });
      continue;
    }

    const propMatch = /^([A-Za-z_$][\w$]*)(\??)\s*:\s*(.+)$/.exec(afterReadonly);
    if (propMatch) {
      members.push({
        name: propMatch[1] ?? '',
        optional: propMatch[2] === '?',
        readonly,
        type: normalizeDeclText(propMatch[3] ?? 'unknown'),
      });
    }
  }

  return members.sort((a, b) => compareAscii(a.name, b.name));
};

/** Parses enum body members into sorted member snapshots. */
export const parseEnumMembers = (body: string): ReadonlyArray<ApiMemberSnapshot> =>
  splitTopLevel(body, ',')
    .map((item) => {
      const [rawName, rawVal] = item.split('=').map((s) => s.trim());
      return {
        name: rawName ?? item,
        optional: false,
        readonly: true,
        type: rawVal ?? rawName ?? item,
      };
    })
    .filter((m) => m.name.length > 0)
    .sort((a, b) => compareAscii(a.name, b.name));
