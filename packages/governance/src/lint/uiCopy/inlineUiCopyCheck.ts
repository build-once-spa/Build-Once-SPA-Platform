import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';
import { checkCopyKeyTuples } from './copyKeyTupleCheck.ts';
import {
  isHumanUiCopyText,
  isNavRouteTabProperty,
  isUiCopyTargetFile,
  stripCssBlocks,
} from './uiCopyPredicates.ts';
import type { InlineUiCopyCheckResult, ResolvedLintInlineUiCopyConfig } from './types.ts';

const DEFAULT_SKIP_DIRS = new Set([
  'node_modules',
  'dist',
  'dist-lib',
  'dist-legacy',
  'dist-packages',
  'dist-workbench',
  '.git',
  'cdk.out',
  'coverage',
]);
const COPY_ATTR_RE = /\b(aria-label|title|placeholder)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
const COPY_TAG_RE = /<(button|a|h[1-3])(?:\s[^>]*)?>([^<]*)<\/\1>/gi;
const COPY_ATTR_NAMES = new Set(['aria-label', 'title', 'placeholder']);
const COPY_TAG_NAMES = new Set(['button', 'a', 'h1', 'h2', 'h3']);

const lineAtOffset = (text: string, offset: number): number => {
  let line = 1;
  for (let i = 0; i < offset && i < text.length; i += 1) {
    if (text[i] === '\n') line += 1;
  }
  return line;
};

const formatHit = (relPath: string, line: number, kind: string, text: string): string => {
  const snippet = text.replace(/\s+/g, ' ').trim().slice(0, 48);
  return `${relPath}:${line}: [no-inline-ui-copy] Inline UI copy "${snippet}" in ${kind}; move human-facing text to a *Labels.ts / *Copy.ts / *Locales.ts module.`;
};

const buildTemplateText = (node: TsModule.NoSubstitutionTemplateLiteral | TsModule.TemplateExpression, ts: typeof TsModule): string => {
  if (ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  return [node.head.text, ...node.templateSpans.map((span) => `__INTERP__${span.literal.text}`)].join('');
};

const scanHtmlTemplate = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  node: TsModule.NoSubstitutionTemplateLiteral | TsModule.TemplateExpression,
  relPath: string,
  hits: string[],
): void => {
  if (ts.isTaggedTemplateExpression(node.parent) && ts.isIdentifier(node.parent.tag) && node.parent.tag.text === 'css') return;
  const cleaned = stripCssBlocks(buildTemplateText(node, ts));
  const baseLine = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;

  for (const match of cleaned.matchAll(COPY_ATTR_RE)) {
    const attrName = match[1] ?? 'attribute';
    const value = match[2] ?? match[3] ?? '';
    if (!isHumanUiCopyText(value)) continue;
    hits.push(formatHit(relPath, baseLine + lineAtOffset(cleaned, match.index ?? 0) - 1, `attribute ${attrName}`, value));
  }

  for (const match of cleaned.matchAll(COPY_TAG_RE)) {
    const tag = match[1] ?? 'element';
    const body = match[2] ?? '';
    if (!isHumanUiCopyText(body)) continue;
    hits.push(formatHit(relPath, baseLine + lineAtOffset(cleaned, match.index ?? 0) - 1, `<${tag}>`, body));
  }
};

const scanFileAst = (ts: typeof TsModule, sf: TsModule.SourceFile, relPath: string): string[] => {
  const hits: string[] = [];

  const visit = (node: TsModule.Node): void => {
    if (ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateExpression(node)) {
      scanHtmlTemplate(ts, sf, node, relPath, hits);
      if (ts.isNoSubstitutionTemplateLiteral(node)) return;
    } else if (ts.isJsxAttribute(node) && ts.isIdentifier(node.name) && COPY_ATTR_NAMES.has(node.name.text)) {
      if (node.initializer && ts.isStringLiteral(node.initializer) && isHumanUiCopyText(node.initializer.text)) {
        const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
        hits.push(formatHit(relPath, line, `JSX attribute ${node.name.text}`, node.initializer.text));
      }
    } else if (ts.isJsxElement(node) && ts.isIdentifier(node.openingElement.tagName)) {
      const tag = node.openingElement.tagName.text;
      if (COPY_TAG_NAMES.has(tag)) {
        for (const child of node.children) {
          if (ts.isJsxText(child) && isHumanUiCopyText(child.text)) {
            const line = sf.getLineAndCharacterOfPosition(child.getStart(sf)).line + 1;
            hits.push(formatHit(relPath, line, `<${tag}>`, child.text));
          }
        }
      }
    } else if (ts.isPropertyAssignment(node) && (ts.isStringLiteral(node.initializer) || ts.isNoSubstitutionTemplateLiteral(node.initializer))) {
      if (isNavRouteTabProperty(ts, node, relPath) && isHumanUiCopyText(node.initializer.text)) {
        const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
        hits.push(formatHit(relPath, line, 'nav/route/tab property', node.initializer.text));
      }
    }
    ts.forEachChild(node, visit);
  };

  visit(sf);
  return hits;
};

const collectFiles = (rootDir: string, skipDirs: ReadonlySet<string>): string[] => {
  const results: string[] = [];

  const walk = (dir: string): void => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (!skipDirs.has(entry.name)) walk(path.join(dir, entry.name));
        continue;
      }
      if (!entry.isFile()) continue;

      const fullPath = path.join(dir, entry.name);
      const rel = path.relative(rootDir, fullPath).replace(/\\/g, '/');
      if (isUiCopyTargetFile(rel)) results.push(fullPath);
    }
  };

  walk(rootDir);
  return results;
};

/** Scans UI source files for un-interpolated multi-letter human copy (`no-inline-ui-copy`). */
export const checkInlineUiCopy = (
  ts: typeof TsModule,
  rootDir: string,
  config: ResolvedLintInlineUiCopyConfig,
  skipDirs: ReadonlySet<string> = DEFAULT_SKIP_DIRS,
): InlineUiCopyCheckResult => {
  if (config.mode === 'off') return { warnings: [], violations: [], filesChecked: 0 };

  const allowed = new Set(config.allowedFiles.map((f) => f.replace(/\\/g, '/')));
  const files = collectFiles(rootDir, skipDirs).filter((f) => !allowed.has(path.relative(rootDir, f).replace(/\\/g, '/')));
  const hits: string[] = [];

  for (const filePath of files) {
    const relPath = path.relative(rootDir, filePath).replace(/\\/g, '/');
    const sf = ts.createSourceFile(filePath, fs.readFileSync(filePath, 'utf8'), ts.ScriptTarget.Latest, true);
    hits.push(...scanFileAst(ts, sf, relPath));
  }

  const tupleRes = checkCopyKeyTuples(ts, rootDir, config, skipDirs);
  const warnings = [...tupleRes.warnings];
  const violations = [...tupleRes.violations];
  if (config.mode === 'warn') warnings.push(...hits);
  else violations.push(...hits);

  return { warnings, violations, filesChecked: files.length };
};
