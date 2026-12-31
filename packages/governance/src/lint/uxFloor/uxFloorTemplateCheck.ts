const BUTTON_TAG_RE = /<button\b([^>]*)>([\s\S]*?)<\/button>/gi;
const ACCESSIBLE_ATTR_RE = /\b(?:aria-label|aria-labelledby|title)\s*=/i;
const INTERPOLATION_RE = /\$\{[^}]+\}/g;
const ICON_INTERPOLATION_RE = /\$\{[^}]*(?:icon|svg|glyph)[^}]*\}/i;
const ICON_GLYPH_ONLY_RE = /^[\s×✕✖✗✘☰⋮⋯••●○◀▶▲▼←→↑↓+?ⓘℹ★☆♡♥⚙🔍🗑✎✏✖️✔️✕]+$/;

const stripTags = (html: string): string => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

const isIconOnlyButtonBody = (innerHtml: string): boolean => {
  const stripped = stripTags(innerHtml);
  if (!stripped) return true;
  if (ICON_GLYPH_ONLY_RE.test(stripped)) return true;

  const withoutIconExprs = stripped.replace(INTERPOLATION_RE, (expr) => (ICON_INTERPOLATION_RE.test(expr) ? '' : 'TEXT')).trim();
  return withoutIconExprs.length === 0;
};

/** Checks HTML/template strings for icon-only `<button>` elements missing `aria-label`, `aria-labelledby`, or `title`. */
export const checkUxFloorTemplates = (content: string, relPath: string): readonly string[] => {
  const hits: string[] = [];

  for (const match of content.matchAll(BUTTON_TAG_RE)) {
    const attrs = match[1] ?? '';
    const inner = match[2] ?? '';
    if (ACCESSIBLE_ATTR_RE.test(attrs)) continue;
    if (!isIconOnlyButtonBody(inner)) continue;

    const line = content.slice(0, match.index ?? 0).split('\n').length;
    hits.push(
      `${relPath}:${line}: icon-only <button> is missing aria-label (or aria-labelledby/title) (RFC-005-PROD-LAUNCH-UX-FLOOR)`,
    );
  }

  return hits;
};
