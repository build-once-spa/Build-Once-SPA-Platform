const REGEX_META_CHAR_PATTERN = /[.*+?^${}()|[\]\\]/g;
const GLOB_META_CHAR_PATTERN = /[.+^${}()|[\]\\]/g;
const DOUBLE_STAR_TOKEN = ':::BUILD_ONCE_DOUBLE_STAR:::';

/** Options for converting a POSIX-style glob pattern into an anchored `RegExp`. */
export interface GlobToRegExpOptions {
  /** Normalize backslashes (`\`) to forward slashes before escaping (default `true`). */
  readonly normalizeBackslashes?: boolean;
  /** Strip a leading `./` prefix before escaping (default `true`). */
  readonly stripLeadingDotSlash?: boolean;
  /** Match `?` as a single non-slash character `[^/]` (default `true`). */
  readonly supportQuestionMark?: boolean;
}

/** Escapes all regular-expression metacharacters in `value` for literal matching. */
export const escapeRegExp = (value: string): string =>
  value.replace(REGEX_META_CHAR_PATTERN, '\\$&');

/** Escapes regex metacharacters except glob wildcards (`*` and `?`) for glob-to-regex conversion. */
export const escapeGlobLiteral = (value: string): string =>
  value.replace(GLOB_META_CHAR_PATTERN, '\\$&');

/** Converts a POSIX-style glob (`**`, `*`, `?`) into a stateless anchored `^...$` `RegExp`. */
export const globToRegExp = (
  pattern: string,
  options: GlobToRegExpOptions = {},
): RegExp => {
  const normalizeBackslashes = options.normalizeBackslashes ?? true;
  const stripLeadingDotSlash = options.stripLeadingDotSlash ?? true;
  const supportQuestionMark = options.supportQuestionMark ?? true;

  let normalized = normalizeBackslashes ? pattern.replace(/\\/g, '/') : pattern;
  if (stripLeadingDotSlash) {
    normalized = normalized.replace(/^\.\//, '');
  }

  let body = escapeGlobLiteral(normalized)
    .replace(/\*\*/g, DOUBLE_STAR_TOKEN)
    .replace(/\*/g, '[^/]*');

  if (supportQuestionMark) {
    body = body.replace(/\?/g, '[^/]');
  }

  return new RegExp(`^${body.replaceAll(DOUBLE_STAR_TOKEN, '.*')}$`);
};
