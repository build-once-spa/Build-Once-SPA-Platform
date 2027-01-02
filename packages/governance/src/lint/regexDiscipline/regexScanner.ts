import type * as TsModule from 'typescript';

const SOURCE_EXT_RE = /\.(?:[cm]?[jt]sx?)$/;
const TEST_FILE_RE = /(?:^|\/)__tests__\/|\.(?:test|spec)\.[cm]?[jt]sx?$|\.d\.ts$/;
const TRIVIAL_CORE_RE = /^(?:\\.|\[(?:\\.|[^\]]){1,4}\]|[.,;:!?/\\\-_ ])$/;

/** Returns `true` when `relPath` is a non-test source file subject to `regex-discipline`. */
export const isRegexDisciplineTargetFile = (relPath: string): boolean => {
  const norm = relPath.replace(/\\/g, '/');
  return SOURCE_EXT_RE.test(norm) && !TEST_FILE_RE.test(norm);
};

/** Splits a regex literal `/pattern/flags` into its pattern body and flags. */
const splitRegexLiteral = (literal: string): { readonly pattern: string; readonly flags: string } => {
  const lastSlash = literal.lastIndexOf('/');
  if (lastSlash <= 0) return { pattern: literal, flags: '' };
  return { pattern: literal.slice(1, lastSlash), flags: literal.slice(lastSlash + 1) };
};

/** Returns `true` for trivial 1-token separator/trim regexes like `/\s+/`, `/\\/g`, `/\/+$/`, `/^\/+/`. */
const isTrivialRegexLiteral = (literal: string): boolean => {
  const { pattern } = splitRegexLiteral(literal);
  const stripped = pattern.replace(/^\^/, '').replace(/\$$/, '').replace(/[+*?]$/, '');
  return stripped.length <= 1 || TRIVIAL_CORE_RE.test(stripped);
};

const collectStatefulModuleRegexes = (ts: typeof TsModule, sf: TsModule.SourceFile): Map<string, string> => {
  const result = new Map<string, string>();
  for (const stmt of sf.statements) {
    if (!ts.isVariableStatement(stmt)) continue;
    for (const decl of stmt.declarationList.declarations) {
      if (!ts.isIdentifier(decl.name) || !decl.initializer) continue;
      if (ts.isRegularExpressionLiteral(decl.initializer)) {
        const { flags } = splitRegexLiteral(decl.initializer.text);
        if (flags.includes('g') || flags.includes('y')) result.set(decl.name.text, flags);
      } else if (ts.isNewExpression(decl.initializer) && ts.isIdentifier(decl.initializer.expression) && decl.initializer.expression.text === 'RegExp') {
        const flagArg = decl.initializer.arguments?.[1];
        if (flagArg && ts.isStringLiteral(flagArg) && (flagArg.text.includes('g') || flagArg.text.includes('y'))) {
          result.set(decl.name.text, flagArg.text);
        }
      }
    }
  }
  return result;
};

const findEnclosingScope = (ts: typeof TsModule, node: TsModule.Node, sf: TsModule.SourceFile): TsModule.Node => {
  let cur: TsModule.Node | undefined = node.parent;
  while (cur && cur !== sf) {
    if (ts.isFunctionLike(cur)) return cur;
    cur = cur.parent;
  }
  return sf;
};

const hasLastIndexResetBefore = (ts: typeof TsModule, scope: TsModule.Node, name: string, beforePos: number): boolean => {
  let found = false;

  const visit = (node: TsModule.Node): void => {
    if (found || node.getStart() >= beforePos) return;
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isPropertyAccessExpression(node.left)) {
      if (ts.isIdentifier(node.left.expression) && node.left.expression.text === name && node.left.name.text === 'lastIndex' && ts.isNumericLiteral(node.right) && node.right.text === '0') {
        found = true;
        return;
      }
    }

    ts.forEachChild(node, visit);
  };

  visit(scope);
  return found;
};

/** Flags module-level `/g` or `/y` regex constants passed to `.test()` or `.exec()` without a prior `lastIndex = 0` reset. */
export const scanStatefulRegexHazards = (ts: typeof TsModule, sf: TsModule.SourceFile, relPath: string): string[] => {
  const stateful = collectStatefulModuleRegexes(ts, sf);
  if (stateful.size === 0) return [];

  const hits: string[] = [];

  const visit = (node: TsModule.Node): void => {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
      const method = node.expression.name.text;
      if ((method === 'test' || method === 'exec') && ts.isIdentifier(node.expression.expression)) {
        const name = node.expression.expression.text;
        const flags = stateful.get(name);
        if (flags !== undefined && !hasLastIndexResetBefore(ts, findEnclosingScope(ts, node, sf), name, node.getStart(sf))) {
          const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
          hits.push(`${relPath}:${line}: [regex-discipline] Stateful /${flags}/ regex "${name}" passed to .${method}() without "${name}.lastIndex = 0" reset; use .matchAll() or a non-global/local RegExp.`);
        }
      }
    }

    ts.forEachChild(node, visit);
  };

  visit(sf);
  return hits;
};

/** Extracts all non-trivial regex literals with 1-based line numbers from a source file. */
export const collectNonTrivialRegexLiterals = (ts: typeof TsModule, sf: TsModule.SourceFile): Array<{ readonly literal: string; readonly line: number }> => {
  const out: Array<{ readonly literal: string; readonly line: number }> = [];
  const visit = (node: TsModule.Node): void => {
    if (ts.isRegularExpressionLiteral(node) && !isTrivialRegexLiteral(node.text)) {
      out.push({ literal: node.text, line: sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1 });
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return out;
};
