/** Parsed `examplesRef` pointer (`<relPath>#<anchor>`). */
export interface ParsedExamplesRef {
  readonly filePath: string;
  readonly anchor: string;
}

/** Extracted `## <RULE-ID>` section with optional structured Bad/Good snippets. */
export interface ExtractedRuleExample {
  readonly rawSection: string;
  readonly badSnippet?: string;
  readonly goodSnippet?: string;
}

const HEADING_RE = /^##\s+(.+?)\s*$/;
const FENCE_RE = /^```/;
const BAD_MARKER_RE = /^(?:\*\*)?Counter-Example\s*\(Bad\):?(?:\*\*)?\s*$/i;
const GOOD_MARKER_RE = /^(?:\*\*)?Example\s*\(Good\):?(?:\*\*)?\s*$/i;

const slugifyHeading = (value: string): string => {
  return value.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
};

/** Parses `<relPath>#<anchor>` into file path and heading anchor, falling back to `fallbackRuleId`. */
export const parseExamplesRef = (
  examplesRef: string,
  fallbackRuleId?: string,
): ParsedExamplesRef | null => {
  const trimmed = examplesRef.trim();
  if (trimmed.length === 0) return null;

  const hashIdx = trimmed.indexOf('#');
  const rawPath = (hashIdx === -1 ? trimmed : trimmed.slice(0, hashIdx)).replace(/^\/+/, '').trim();
  const rawAnchor = (hashIdx === -1 ? (fallbackRuleId ?? '') : trimmed.slice(hashIdx + 1) || (fallbackRuleId ?? '')).trim();
  if (rawPath.length === 0 || rawAnchor.length === 0) return null;

  return { filePath: rawPath, anchor: rawAnchor };
};

const splitBadAndGood = (sectionLines: readonly string[]): { readonly bad?: string; readonly good?: string } => {
  const badLines: string[] = [];
  const goodLines: string[] = [];
  let bucket: 'none' | 'bad' | 'good' = 'none';
  let inFence = false;

  for (const line of sectionLines) {
    if (FENCE_RE.test(line.trim())) inFence = !inFence;
    if (!inFence) {
      if (BAD_MARKER_RE.test(line.trim())) {
        bucket = 'bad';
        continue;
      }
      if (GOOD_MARKER_RE.test(line.trim())) {
        bucket = 'good';
        continue;
      }
    }
    if (bucket === 'bad') badLines.push(line);
    else if (bucket === 'good') goodLines.push(line);
  }

  const bad = badLines.join('\n').trim();
  const good = goodLines.join('\n').trim();
  return {
    ...(bad.length === 0 ? {} : { bad }),
    ...(good.length === 0 ? {} : { good }),
  };
};

/** Extracts the `## <ID>` section matching `anchorOrRuleId` from an examples markdown document. */
export const extractRuleExampleSection = (
  markdown: string,
  anchorOrRuleId: string,
): ExtractedRuleExample | null => {
  const targetSlug = slugifyHeading(anchorOrRuleId);
  if (targetSlug.length === 0) return null;

  const lines = markdown.split(/\r?\n/);
  const collected: string[] = [];
  let capturing = false;
  let inFence = false;

  for (const line of lines) {
    if (FENCE_RE.test(line.trim())) inFence = !inFence;
    if (!inFence) {
      const match = HEADING_RE.exec(line);
      if (match !== null) {
        if (capturing) break;
        if (slugifyHeading(match[1] ?? '') === targetSlug) {
          capturing = true;
          continue;
        }
      }
    }
    if (capturing) collected.push(line);
  }

  if (!capturing) return null;
  const rawSection = collected.join('\n').trim();
  if (rawSection.length === 0) return null;

  const { bad, good } = splitBadAndGood(collected);
  return {
    rawSection,
    ...(bad === undefined ? {} : { badSnippet: bad }),
    ...(good === undefined ? {} : { goodSnippet: good }),
  };
};

/** Formats an extracted example concisely for semantic advisory prompt grounding. */
export const formatCompactExampleForPrompt = (
  example: ExtractedRuleExample,
  maxChars = 360,
): string => {
  const parts: string[] = [];
  if (example.badSnippet) parts.push(`Bad: ${example.badSnippet}`);
  if (example.goodSnippet) parts.push(`Good: ${example.goodSnippet}`);
  const combined = parts.length > 0 ? parts.join('\n') : example.rawSection;
  if (combined.length <= maxChars) return combined;
  return `${combined.slice(0, maxChars - 3)}...`;
};
