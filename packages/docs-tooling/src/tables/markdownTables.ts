/** Canonical column alignment options for generated GitHub-Flavored Markdown tables. */
export const TABLE_ALIGNMENT = /*#__PURE__*/ Object.freeze({
  LEFT: 'left',
  CENTER: 'center',
  RIGHT: 'right',
} as const);

/** Column alignment options for generated GitHub-Flavored Markdown tables. */
export type TableAlignment = (typeof TABLE_ALIGNMENT)[keyof typeof TABLE_ALIGNMENT];

/** Formatting options for Markdown table rendering. */
export interface MarkdownTableOptions { readonly alignments?: readonly TableAlignment[]; readonly emptyCell?: string; }

const ALIGN_TOKEN: Readonly<Record<TableAlignment, string>> = {
  [TABLE_ALIGNMENT.LEFT]: ':---',
  [TABLE_ALIGNMENT.CENTER]: ':---:',
  [TABLE_ALIGNMENT.RIGHT]: '---:',
};

const formatCell = (value: unknown, emptyCell: string): string => {
  if (value === null || value === undefined || value === '') return emptyCell;
  return (typeof value === 'object' ? JSON.stringify(value) : String(value)).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ').trim() || emptyCell;
};

/** Parses RFC-4180 CSV text (supporting quoted fields and escaped quotes) into string rows. */
export const parseCsvRows = (csvText: string, delimiter = ','): string[][] => {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i += 1) {
    const ch = csvText[i] ?? '';
    const next = csvText[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') inQuotes = false; else field += ch;
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
      continue;
    }
    if (ch === delimiter) {
      row.push(field);
      field = '';
      continue;
    }

    if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && next === '\n') i += 1;
      row.push(field);
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      field = '';
      continue;
    }
    field += ch;
  }

  row.push(field);
  if (row.some((c) => c.length > 0)) rows.push(row);
  return rows;
};

/** Renders headers and data rows as a GitHub-Flavored Markdown table. */
export const renderMarkdownTable = (headers: readonly string[], rows: readonly (readonly unknown[])[], options: MarkdownTableOptions = {}): string => {
  if (headers.length === 0) return '';
  const emptyCell = options.emptyCell ?? '';
  const headerLine = `| ${headers.map((h) => formatCell(h, emptyCell)).join(' | ')} |`;
  const sepLine = `| ${headers.map((_, idx) => ALIGN_TOKEN[options.alignments?.[idx] ?? TABLE_ALIGNMENT.LEFT]).join(' | ')} |`;
  const bodyLines = rows.map((cells) => `| ${headers.map((_, idx) => formatCell(cells[idx], emptyCell)).join(' | ')} |`);
  return [headerLine, sepLine, ...bodyLines].join('\n');
};

/** Formats an array of structured records into a Markdown table using inferred or explicit columns. */
export const formatJsonRecordsAsMarkdownTable = (records: readonly Readonly<Record<string, unknown>>[], columns?: readonly string[], options: MarkdownTableOptions = {}): string => {
  const cols = columns ?? [...new Set(records.flatMap((rec) => Object.keys(rec)))];
  return cols.length === 0 ? '' : renderMarkdownTable(cols, records.map((rec) => cols.map((col) => rec[col])), options);
};

/** Converts CSV text directly into a Markdown table using the first row as headers. */
export const csvToMarkdownTable = (csvText: string, options: MarkdownTableOptions & { readonly delimiter?: string } = {}): string => {
  const [headers, ...rows] = parseCsvRows(csvText, options.delimiter);
  return headers ? renderMarkdownTable(headers, rows, options) : '';
};
