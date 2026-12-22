/** Jira status payload subset inspected to determine open vs. closed state. */
export interface JiraStatusShape {
  readonly name?: string;
  readonly statusCategory?: { readonly key?: string };
}

/** Converts plain multiline Markdown/text into a valid Jira Cloud REST v3 ADF document. */
export function textToAdf(text: string): Record<string, unknown> {
  const paragraphs = text.split(/\n{2,}/).map((block) => ({
    type: 'paragraph',
    content: block ? [{ type: 'text', text: block }] : [],
  }));

  return {
    type: 'doc',
    version: 1,
    content: paragraphs.length > 0 ? paragraphs : [{ type: 'paragraph', content: [] }],
  };
}

/** Extracts plain text recursively from a Jira Cloud REST v3 ADF node or string fallback. */
export function adfToText(node: unknown): string {
  if (typeof node === 'string') return node;
  if (!node || typeof node !== 'object') return '';

  const record = node as { readonly text?: unknown; readonly content?: unknown };
  const parts: string[] = [];

  if (typeof record.text === 'string') parts.push(record.text);
  if (Array.isArray(record.content)) {
    for (const child of record.content) {
      const text = adfToText(child);
      if (text) parts.push(text);
    }
  }

  return parts.join('\n');
}

/** Returns true when a Jira status represents a completed/closed workflow category. */
export function isJiraClosedStatus(status: JiraStatusShape | undefined): boolean {
  if (!status) return false;
  const category = status.statusCategory?.key?.toLowerCase();
  if (category === 'done') return true;

  const name = status.name?.toLowerCase() ?? '';
  return name === 'done' || name === 'closed' || name === 'resolved';
}
