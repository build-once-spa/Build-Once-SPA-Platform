/** Minimal `<style>` element surface required for head stylesheet injection. */
export interface HeadStylesheetElementLike {
  id: string;
  textContent: string | null;
}

/** Minimal `document` surface required for SSR-safe head stylesheet injection. */
export interface HeadStylesheetDocumentLike<
  TElement extends HeadStylesheetElementLike = HeadStylesheetElementLike,
> {
  readonly head: { appendChild(node: TElement): unknown } | null;
  getElementById(id: string): unknown;
  createElement(tagName: 'style'): TElement;
}

/**
 * SSR-safe, idempotent `<style id="...">` injector into `<head>`.
 * No-ops when `id` is empty, `document` / `head` is unavailable, or `#<id>` already exists.
 */
export const ensureHeadStylesheet = <
  TElement extends HeadStylesheetElementLike = HeadStylesheetElementLike,
>(
  id: string,
  css: string,
  doc?: HeadStylesheetDocumentLike<TElement>,
): void => {
  if (!id) return;

  if (doc) {
    if (!doc.head || doc.getElementById(id)) return;
    const styleEl = doc.createElement('style');
    styleEl.id = id;
    styleEl.textContent = css;
    doc.head.appendChild(styleEl);
    return;
  }

  if (typeof document === 'undefined' || !document.head || document.getElementById(id)) return;
  const styleEl = document.createElement('style');
  styleEl.id = id;
  styleEl.textContent = css;
  document.head.appendChild(styleEl);
};
