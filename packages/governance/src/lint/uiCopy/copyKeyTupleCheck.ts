import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';
import { RULE_MODE } from '#config/ruleModeEnums.ts';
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
const SOURCE_EXT_RE = /\.(?:ts|tsx|mts|js|jsx|mjs)$/;
const TEST_FILE_RE = /(?:^|\/)__tests__\/|\.(?:test|spec)\.[cm]?[jt]sx?$|\.d\.ts$/;
const LABEL_KEYS_NAME_RE = /_LABEL_KEYS$/;

/** Returns `true` when `relPath` is a non-test source file scanned for `*_LABEL_KEYS` tuple catalogs. */
const isCopyKeyTupleTargetFile = (relPath: string): boolean => {
  const norm = relPath.replace(/\\/g, '/');
  return SOURCE_EXT_RE.test(norm) && !TEST_FILE_RE.test(norm);
};

const unwrapArrayLiteral = (ts: typeof TsModule, expr: TsModule.Expression): TsModule.ArrayLiteralExpression | undefined => {
  let cur: TsModule.Expression = expr;
  while (ts.isAsExpression(cur) || ts.isSatisfiesExpression(cur) || ts.isParenthesizedExpression(cur)) {
    cur = cur.expression;
  }
  return ts.isArrayLiteralExpression(cur) ? cur : undefined;
};

const isStringTupleArray = (ts: typeof TsModule, arr: TsModule.ArrayLiteralExpression): boolean =>
  arr.elements.length > 0 && arr.elements.every((el) => ts.isStringLiteral(el) || ts.isNoSubstitutionTemplateLiteral(el));

/** Scans a single AST for `*_LABEL_KEYS = [...] as const` string-tuple UI copy-key catalogs. */
const scanCopyKeyTuplesInFile = (ts: typeof TsModule, sf: TsModule.SourceFile, relPath: string): string[] => {
  const hits: string[] = [];

  const visit = (node: TsModule.Node): void => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && LABEL_KEYS_NAME_RE.test(node.name.text) && node.initializer) {
      const arr = unwrapArrayLiteral(ts, node.initializer);
      if (arr && isStringTupleArray(ts, arr)) {
        const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
        hits.push(
          `${relPath}:${line}: [no-inline-ui-copy] Copy-key tuple "${node.name.text} = [...] as const" duplicates the copy record keys; derive keys from a frozen copy record (Object.freeze({ ... } as const)) with keyof typeof instead.`,
        );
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
      if (isCopyKeyTupleTargetFile(path.relative(rootDir, fullPath))) results.push(fullPath);
    }
  };

  walk(rootDir);
  return results;
};

/** Scans non-test source files for `*_LABEL_KEYS = [...] as const` UI copy-key tuples (`no-inline-ui-copy`). */
export const checkCopyKeyTuples = (
  ts: typeof TsModule,
  rootDir: string,
  config: ResolvedLintInlineUiCopyConfig,
  skipDirs: ReadonlySet<string> = DEFAULT_SKIP_DIRS,
): InlineUiCopyCheckResult => {
  const effectiveMode = config.copyKeyTupleMode ?? config.mode;
  if (effectiveMode === RULE_MODE.OFF) return { warnings: [], violations: [], filesChecked: 0 };

  const allowed = new Set(config.allowedFiles.map((f) => f.replace(/\\/g, '/')));
  const files = collectFiles(rootDir, skipDirs).filter((f) => !allowed.has(path.relative(rootDir, f).replace(/\\/g, '/')));
  const hits: string[] = [];

  for (const filePath of files) {
    const relPath = path.relative(rootDir, filePath).replace(/\\/g, '/');
    const sf = ts.createSourceFile(filePath, fs.readFileSync(filePath, 'utf8'), ts.ScriptTarget.Latest, true);
    hits.push(...scanCopyKeyTuplesInFile(ts, sf, relPath));
  }

  return effectiveMode === RULE_MODE.WARN
    ? { warnings: hits, violations: [], filesChecked: files.length }
    : { warnings: [], violations: hits, filesChecked: files.length };
};
