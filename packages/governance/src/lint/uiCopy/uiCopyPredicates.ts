import type * as TsModule from 'typescript';

const UI_TARGET_RE = /^(?:packages\/ui-[^/]+\/src\/|(?:.*\/)?src\/(?:routes|components)\/)/;
const UI_SKIP_SUFFIX_RE = /(?:Labels|Copy|Locales|Constants|Enums)\.[cm]?[jt]sx?$/;
const TEST_FILE_RE = /(?:^|\/)__tests__\/|\.(?:test|spec)\.[cm]?[jt]sx?$|\.d\.ts$/;
const SOURCE_EXT_RE = /\.(?:ts|tsx|mts|js|jsx|mjs)$/;

const URL_RE = /^(?:https?:\/\/[^\s]*|mailto:[^\s]*|tel:[^\s]*|\/[^\s]*|#[^\s]*)$/i;
const TOKEN_OR_ICON_RE = /^(?:[a-z][a-z0-9]*(?:[-_:][a-z0-9]+)+|(?:icon|mdi|fa|bi|lucide|heroicon)[-:][^\s]+|\.[a-z0-9]+|[a-z]+\/[a-z0-9.+-]+)$/i;
const CAMEL_ID_RE = /^[a-z]+(?:[A-Z][a-z0-9]*)+$/;
const MULTI_LETTER_RE = /[A-Za-z]{2,}/;

const NAV_SIBLING_KEYS = new Set([
  'path',
  'route',
  'href',
  'to',
  'tab',
  'tabId',
  'nav',
  'icon',
  'badge',
  'children',
  'items',
  'view',
  'panel',
]);
const NAV_CONTEXT_NAME_RE = /nav|route|tab|menu|sidebar|breadcrumb|link|step/i;

/** Returns `true` when `relPath` is a UI source file subject to `no-inline-ui-copy`. */
export const isUiCopyTargetFile = (relPath: string): boolean => {
  const norm = relPath.replace(/\\/g, '/');
  if (!SOURCE_EXT_RE.test(norm) || TEST_FILE_RE.test(norm)) return false;
  if (UI_SKIP_SUFFIX_RE.test(norm)) return false;
  return UI_TARGET_RE.test(norm);
};

/** Returns `true` when `raw` looks like un-interpolated multi-letter human UI copy rather than an ID, URL, or icon token. */
export const isHumanUiCopyText = (raw: string): boolean => {
  const text = raw.replace(/\s+/g, ' ').trim();
  if (!text || text.includes('__INTERP__') || text.includes('${')) return false;
  if (!MULTI_LETTER_RE.test(text)) return false;
  if (URL_RE.test(text) || TOKEN_OR_ICON_RE.test(text) || CAMEL_ID_RE.test(text)) return false;
  return true;
};

/** Replaces `<style>...</style>` blocks with spaces while preserving newline positions for accurate line numbers. */
export const stripCssBlocks = (raw: string): string =>
  raw.replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, (block) => block.replace(/[^\n]/g, ' '));

const getPropName = (ts: typeof TsModule, nameNode: TsModule.PropertyName): string | undefined => {
  if (ts.isIdentifier(nameNode) || ts.isStringLiteral(nameNode) || ts.isNumericLiteral(nameNode)) {
    return nameNode.text;
  }
  return undefined;
};

/** Returns `true` when a `label:` or `title:` property sits inside a nav, route, or tab object/context. */
export const isNavRouteTabProperty = (ts: typeof TsModule, prop: TsModule.PropertyAssignment, relPath: string): boolean => {
  const key = getPropName(ts, prop.name);
  if (key !== 'label' && key !== 'title') return false;

  const obj = prop.parent;
  if (!ts.isObjectLiteralExpression(obj)) return false;

  for (const sibling of obj.properties) {
    if (!ts.isPropertyAssignment(sibling)) continue;
    const sibKey = getPropName(ts, sibling.name);
    if (sibKey && NAV_SIBLING_KEYS.has(sibKey)) return true;
  }

  let cur: TsModule.Node | undefined = obj.parent;
  while (cur) {
    if (ts.isVariableDeclaration(cur) && ts.isIdentifier(cur.name) && NAV_CONTEXT_NAME_RE.test(cur.name.text)) return true;
    if (ts.isPropertyAssignment(cur)) {
      const parentKey = getPropName(ts, cur.name);
      if (parentKey && NAV_CONTEXT_NAME_RE.test(parentKey)) return true;
    }
    cur = cur.parent;
  }

  return /(?:^|\/)routes\/|(?:nav|route|tab|menu|sidebar)/i.test(relPath);
};
