/** Parsed merge-queue section block extracted from handoff Markdown. */
export interface QueueBlock {
  readonly heading: string;
  readonly body: string;
}

/** Parsed numbered item inside a merge-queue block. */
export interface QueueItem {
  readonly order: number;
  readonly text: string;
  readonly linkedTarget?: string;
}

interface MutableQueueItem {
  readonly order: number;
  readonly lines: string[];
}

export const NO_QUEUE_REQUIRED = /\bno (?:ordered )?merge queue (?:is )?required\b/i;
export const MERGE_QUEUE_HEADING = /^(#{1,6})\s+.*\bmerge\s+queue\b/i;
const ORDERED_ITEM = /^\s{0,3}(\d+)[.)]\s+(.+)$/;
const LINK = /\[[^\]]+\]\((https?:\/\/[^)\s]+)\)/;
const TARGET_URL = /\/(?:pull|issues)\/\d+(?:$|[?#])/;

/** Extracts the `Merge Queue` section heading and body up to the next peer/higher heading. */
export const extractQueueBlock = (markdown: string): QueueBlock | null => {
  const lines = markdown.split('\n');
  const startIndex = lines.findIndex((line) => MERGE_QUEUE_HEADING.test(line));
  if (startIndex < 0) return null;

  const level = (MERGE_QUEUE_HEADING.exec(lines[startIndex] ?? '')?.[1] ?? '#').length;
  const body: string[] = [];
  for (let index = startIndex + 1; index < lines.length; index += 1) {
    const line = lines[index] ?? '';
    const heading = /^(#{1,6})\s+/.exec(line);
    if (heading && (heading[1] ?? '').length <= level) break;
    body.push(line);
  }

  return { heading: lines[startIndex] ?? '', body: body.join('\n') };
};

/** Parses numbered queue items and extracts linked PR/issue URLs. */
export const parseQueueItems = (body: string): QueueItem[] => {
  const raw: MutableQueueItem[] = [];
  let current: MutableQueueItem | null = null;

  for (const line of body.split('\n')) {
    const match = ORDERED_ITEM.exec(line);
    if (match) {
      const order = Number(match[1]);
      if (Number.isSafeInteger(order)) {
        current = { order, lines: [match[2] ?? ''] };
        raw.push(current);
        continue;
      }
    }
    if (current !== null) current.lines.push(line);
  }

  return raw.map((item) => {
    const text = item.lines.join('\n');
    const url = LINK.exec(text)?.[1];
    return {
      order: item.order,
      text,
      ...(url !== undefined && TARGET_URL.test(url) ? { linkedTarget: url } : {}),
    };
  });
};
