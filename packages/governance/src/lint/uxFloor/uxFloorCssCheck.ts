const BASE_SELECTOR_BLOCK_RE = /(?:^|[\s,}])(?:html|body|:root)(?:\s*,\s*(?:html|body|:root))*\s*\{([^}]*)\}/gi;
const FONT_SIZE_DECL_RE = /\bfont-size\s*:\s*([0-9]+(?:\.[0-9]+)?)\s*(px|rem|em|%)(?![a-z0-9_-])/i;

const toEquivalentPx = (value: number, unit: string): number => {
  const lower = unit.toLowerCase();
  if (lower === 'px') return value;
  if (lower === 'rem' || lower === 'em') return value * 16;
  if (lower === '%') return (value / 100) * 16;
  return 16;
};

/** Checks CSS/template strings for base `html`/`body`/`:root` `font-size` rules below `minBaseFontSizePx` (default `16px`). */
export const checkUxFloorCss = (
  content: string,
  relPath: string,
  minBaseFontSizePx = 16,
): readonly string[] => {
  const hits: string[] = [];

  for (const match of content.matchAll(BASE_SELECTOR_BLOCK_RE)) {
    const body = match[1] ?? '';
    const decl = FONT_SIZE_DECL_RE.exec(body);
    if (!decl) continue;

    const rawVal = Number(decl[1]);
    const unit = decl[2] ?? 'px';
    if (!Number.isFinite(rawVal)) continue;

    const eqPx = toEquivalentPx(rawVal, unit);
    if (eqPx < minBaseFontSizePx) {
      const line = content.slice(0, match.index ?? 0).split('\n').length;
      hits.push(
        `${relPath}:${line}: base html/body font-size "${rawVal}${unit}" (${eqPx}px) is below ${minBaseFontSizePx}px UX Floor (RFC-005-PROD-LAUNCH-UX-FLOOR)`,
      );
    }
  }

  return hits;
};
