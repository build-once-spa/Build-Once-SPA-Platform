import { redactText } from '#agentic/skills/miner/minerRedactor';
import type {
  PromptCorrectionEntry,
  SemanticEquivalenceEntry,
  SemanticEquivalencesLedger,
} from './types.ts';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TABLE_HEADER_RE = /^\|\s*date\s*\|/i;
const TABLE_SEP_RE = /^\|\s*:?-{3,}/;

const assertSafeLedgerText = (label: string, value: string): string => {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new Error(`Invalid provenance ${label}: value must be non-empty.`);
  }

  const check = redactText(trimmed);
  if (check.counts.tokens > 0 || check.counts.emails > 0 || check.counts.paths > 0) {
    throw new Error(`Unsafe provenance ${label}: detected secret token, email, or workstation path.`);
  }

  return trimmed;
};

/** Validates a parsed or JSON-serialized `SemanticEquivalencesLedger` (`schemaVersion: '1.0'`). */
export const validateSemanticEquivalences = (raw: unknown): SemanticEquivalencesLedger => {
  const data: unknown = typeof raw === 'string' ? JSON.parse(raw) : raw;
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    throw new Error('Semantic equivalences ledger must be a JSON object.');
  }

  const schemaVersion: unknown = Reflect.get(data, 'schemaVersion');
  if (schemaVersion !== '1.0') {
    throw new Error(`Unsupported semantic equivalences schemaVersion "${String(schemaVersion)}"; expected "1.0".`);
  }

  const rawEntries: unknown = Reflect.get(data, 'entries');
  if (!Array.isArray(rawEntries)) {
    throw new Error('Semantic equivalences ledger must define an entries[] array.');
  }

  const entries: SemanticEquivalenceEntry[] = rawEntries.map((item, idx) => {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) {
      throw new Error(`Semantic equivalence entries[${idx}] must be an object.`);
    }

    const alias = Reflect.get(item, 'alias');
    const canonical = Reflect.get(item, 'canonical');
    if (typeof alias !== 'string' || typeof canonical !== 'string') {
      throw new Error(`Semantic equivalence entries[${idx}] requires string alias and canonical fields.`);
    }

    return {
      alias: assertSafeLedgerText(`entries[${idx}].alias`, alias),
      canonical: assertSafeLedgerText(`entries[${idx}].canonical`, canonical),
    };
  });

  return { schemaVersion: '1.0', entries };
};

/** Validates a secret-/PII-free Prompt Corrections Markdown ledger and returns parsed entries. */
export const validatePromptCorrectionsMarkdown = (markdown: string): readonly PromptCorrectionEntry[] => {
  if (typeof markdown !== 'string' || markdown.trim().length === 0) {
    throw new Error('Prompt corrections Markdown must be non-empty.');
  }

  const safety = redactText(markdown);
  if (safety.counts.tokens > 0 || safety.counts.emails > 0 || safety.counts.paths > 0) {
    throw new Error('Prompt corrections Markdown contains secret tokens, emails, or workstation paths.');
  }

  const lines = markdown.split(/\r?\n/);
  const headerIdx = lines.findIndex((line) => TABLE_HEADER_RE.test(line.trim()));
  if (headerIdx < 0) {
    throw new Error('Prompt corrections Markdown is missing a `| Date | Paraphrase | Status |` table header.');
  }

  const entries: PromptCorrectionEntry[] = [];
  for (let i = headerIdx + 1; i < lines.length; i += 1) {
    const trimmed = (lines[i] ?? '').trim();
    if (!trimmed.startsWith('|')) {
      if (trimmed.length === 0) continue;
      break;
    }
    if (TABLE_SEP_RE.test(trimmed)) continue;

    const cells = trimmed.slice(1, trimmed.endsWith('|') ? -1 : undefined).split('|').map((c) => c.trim());
    const date = cells[0] ?? '';
    const paraphrase = cells[1] ?? '';
    const status = cells[2] ?? '';
    if (!ISO_DATE_RE.test(date) || paraphrase.length === 0 || status.length === 0) {
      throw new Error(`Invalid prompt corrections table row at line ${i + 1}: expected YYYY-MM-DD, paraphrase, and status.`);
    }

    entries.push({ date, paraphrase, status });
  }

  return entries;
};

/** Renders a clean, vendor-neutral Prompt Corrections Markdown ledger template. */
export const renderPromptCorrectionsTemplate = (entries: readonly PromptCorrectionEntry[] = []): string => {
  const rows = entries.map((e) => `| ${assertSafeLedgerText('date', e.date)} | ${assertSafeLedgerText('paraphrase', e.paraphrase)} | ${assertSafeLedgerText('status', e.status)} |`);

  return [
    '# Prompt Corrections Ledger',
    '',
    '> Secret- and PII-free ledger mapping reviewed prompt signals to canonical context rules.',
    '',
    '| Date | Short Paraphrase (Secret- & PII-Free) | Status |',
    '| :--- | :--- | :--- |',
    ...rows,
    '',
  ].join('\n');
};

/** Renders a schema-versioned (`1.0`) semantic equivalences JSON template. */
export const renderSemanticEquivalencesTemplate = (entries: readonly SemanticEquivalenceEntry[] = []): string => {
  const validated = validateSemanticEquivalences({ schemaVersion: '1.0', entries });
  return `${JSON.stringify(validated, null, 2)}\n`;
};
