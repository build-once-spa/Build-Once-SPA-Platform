import type * as TsModule from 'typescript';
import { TEMPLATE_CENSUS_CLASS, type TemplateCensusClass } from './literalCensusEnums.ts';

const AUTH_HEADER_PREFIX_RE = /^(Bearer|Basic|Token)\s+$/i;
const HEADER_COLON_PREFIX_RE = /^(Authorization|Content-Type|Cache-Control|Accept|User-Agent|X-[A-Za-z0-9-]+):\s*/i;
const URL_SCHEME_PREFIX_RE = /^(https?|wss?|file|data):\/\/|^mailto:|^arn:aws:/i;
const SELECTOR_PREFIX_RE = /^\[(?:data|aria)-|^[.#][a-zA-Z][\w-]*|^sbc-[a-z0-9-]*|^--[a-z0-9-]+/;
const SELECTOR_ATTR_RE = /\[(?:data|aria)-[a-z0-9-]+=/i;
const COMMENT_MARKER_PREFIX_RE = /^<!--\s*[a-zA-Z0-9_-]+:/;
const SIMPLE_GLUE_CHUNK_RE = /^[\s.,:;!?/\\|@#%^&*~`'"()[\]{}<>+-]?$/;
const ROUTE_SEGMENT_RE = /^\/[a-zA-Z0-9_-]+/;
const KEY_PREFIX_SUFFIX_RE = /[:_-]$/;
const KEY_PREFIX_BODY_RE = /^[a-zA-Z0-9_.-]+[:/][a-zA-Z0-9_.-]*$/;
const COMPACT_WHITESPACE_RE = /\s/;

/** Extracts canonical static skeleton and `TemplateHead` prefix from a `TemplateExpression`. */
export const extractTemplateSkeleton = (
  node: TsModule.TemplateExpression,
): { readonly skeleton: string; readonly headPrefix: string } => {
  const headPrefix = node.head.text;
  const parts = [headPrefix];
  for (const span of node.templateSpans) {
    parts.push(`\${...}${span.literal.text}`);
  }
  return { skeleton: parts.join(''), headPrefix };
};

/** Returns true when all static template chunks are empty or single punctuation/whitespace chars (`simple-glue`). */
const isSimpleTemplateGlue = (node: TsModule.TemplateExpression): boolean => {
  if (!SIMPLE_GLUE_CHUNK_RE.test(node.head.text)) return false;
  return node.templateSpans.every((span) => SIMPLE_GLUE_CHUNK_RE.test(span.literal.text));
};

const isStructuredPrefixOrKey = (headPrefix: string, skeleton: string, parts: readonly string[]): boolean => {
  if (AUTH_HEADER_PREFIX_RE.test(headPrefix) || HEADER_COLON_PREFIX_RE.test(headPrefix)) return true;
  if (URL_SCHEME_PREFIX_RE.test(headPrefix) || COMMENT_MARKER_PREFIX_RE.test(headPrefix)) return true;
  if (SELECTOR_PREFIX_RE.test(headPrefix) || SELECTOR_ATTR_RE.test(skeleton)) return true;

  if (COMPACT_WHITESPACE_RE.test(skeleton)) return false;
  if (parts.some((part) => part.includes('#') || ROUTE_SEGMENT_RE.test(part))) return true;
  if (headPrefix.startsWith('/')) return true;
  return headPrefix.length > 0 && (KEY_PREFIX_SUFFIX_RE.test(headPrefix) || KEY_PREFIX_BODY_RE.test(headPrefix));
};

/**
 * Classifies one `TemplateExpression` AST node into `STRUCTURED_TEMPLATE_CANDIDATE`
 * (keys, prefixes, selectors, URLs, headers, route paths) vs `TEMPLATE_PROSE_OR_GLUE`
 * (one-off prose, simple 1-char delimiter glue, multi-line markup).
 */
export const classifyTemplateExpression = (
  node: TsModule.TemplateExpression,
): TemplateCensusClass => {
  if (isSimpleTemplateGlue(node)) {
    return TEMPLATE_CENSUS_CLASS.TEMPLATE_PROSE_OR_GLUE;
  }

  const { skeleton, headPrefix } = extractTemplateSkeleton(node);
  const parts = [headPrefix, ...node.templateSpans.map((span) => span.literal.text)];

  if (parts.some((part) => part.includes('\n'))) {
    return TEMPLATE_CENSUS_CLASS.TEMPLATE_PROSE_OR_GLUE;
  }
  if (headPrefix.trimStart().startsWith('<') && !COMMENT_MARKER_PREFIX_RE.test(headPrefix) && skeleton.includes('>')) {
    return TEMPLATE_CENSUS_CLASS.TEMPLATE_PROSE_OR_GLUE;
  }

  if (isStructuredPrefixOrKey(headPrefix, skeleton, parts)) {
    return TEMPLATE_CENSUS_CLASS.STRUCTURED_TEMPLATE_CANDIDATE;
  }
  return TEMPLATE_CENSUS_CLASS.TEMPLATE_PROSE_OR_GLUE;
};
