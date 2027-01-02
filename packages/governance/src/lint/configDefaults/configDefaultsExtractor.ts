import { PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';

const TRIVIAL_NUMBERS = new Set([
  -1,
  0,
  1,
  2,
  10,
  100,
]);
const SKIP_SUFFIX_RE = /(?:Defaults|Constants|Enums)\.[cm]?tsx?$/;
const TEST_FILE_RE = /(?:^|\/)__tests__\/|\.(?:test|spec)\.[cm]?[jt]sx?$|\.d\.ts$/;
const TS_FILE_RE = /\.(?:ts|tsx|mts)$/;

/** Extracted non-trivial literal default occurrence inside a TypeScript file. */
interface ExtractedDefaultOccurrence {
  readonly key: string;
  readonly display: string;
  readonly kind: string;
  readonly line: number;
}

/** Package identity for grouping repeated defaults within the same package. */
export interface PackageOwnerInfo {
  readonly pkgKey: string;
  readonly pkgLabel: string;
}

/** Returns `true` when `relPath` is a non-test `.ts` file not ending in `*Defaults.ts`, `*Constants.ts`, or `*Enums.ts`. */
export const isConfigDefaultsTargetFile = (relPath: string): boolean => {
  const norm = relPath.replace(/\\/g, '/');
  if (!TS_FILE_RE.test(norm) || TEST_FILE_RE.test(norm)) return false;
  return !SKIP_SUFFIX_RE.test(norm);
};

const extractLiteralKey = (ts: typeof TsModule, expr: TsModule.Expression): { key: string; display: string } | null => {
  if (ts.isStringLiteral(expr) || ts.isNoSubstitutionTemplateLiteral(expr)) {
    if (expr.text === '') return null;
    return { key: `str:${expr.text}`, display: JSON.stringify(expr.text) };
  }

  if (ts.isNumericLiteral(expr)) {
    const num = Number(expr.text);
    if (!Number.isFinite(num) || TRIVIAL_NUMBERS.has(num)) return null;
    return { key: `num:${num}`, display: String(num) };
  }

  if (ts.isPrefixUnaryExpression(expr) && expr.operator === ts.SyntaxKind.MinusToken && ts.isNumericLiteral(expr.operand)) {
    const num = -Number(expr.operand.text);
    if (!Number.isFinite(num) || TRIVIAL_NUMBERS.has(num)) return null;
    return { key: `num:${num}`, display: String(num) };
  }

  return null;
};

const isSetTimeoutCall = (ts: typeof TsModule, node: TsModule.CallExpression): boolean => {
  if (ts.isIdentifier(node.expression)) return node.expression.text === 'setTimeout';
  if (ts.isPropertyAccessExpression(node.expression)) return node.expression.name.text === 'setTimeout';
  return false;
};

/** Extracts non-trivial default-parameter initializers, `??` fallbacks, and `setTimeout` delays from a source file. */
export const extractNonTrivialDefaults = (ts: typeof TsModule, sf: TsModule.SourceFile): ExtractedDefaultOccurrence[] => {
  const results: ExtractedDefaultOccurrence[] = [];

  const record = (kind: string, expr: TsModule.Expression): void => {
    const lit = extractLiteralKey(ts, expr);
    if (!lit) return;
    const line = sf.getLineAndCharacterOfPosition(expr.getStart(sf)).line + 1;
    results.push({
      key: lit.key,
      display: lit.display,
      kind,
      line,
    });
  };

  const visit = (node: TsModule.Node): void => {
    if (ts.isParameter(node) && node.initializer) {
      record('default-parameter', node.initializer);
    } else if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken) {
      record('nullish-fallback', node.right);
    } else if (ts.isCallExpression(node) && isSetTimeoutCall(ts, node) && node.arguments.length >= 2) {
      const delayArg = node.arguments[1];
      if (delayArg) record('setTimeout-delay', delayArg);
    }
    ts.forEachChild(node, visit);
  };

  visit(sf);
  return results;
};

/** Resolves the owning package directory and display name for `filePath` within `rootDir`. */
export const resolveOwningPackage = (
  filePath: string,
  rootDir: string,
  cache: Map<string, PackageOwnerInfo>,
): PackageOwnerInfo => {
  let cur = path.dirname(filePath);
  const visited: string[] = [];

  while (cur.startsWith(rootDir)) {
    const cached = cache.get(cur);
    if (cached) {
      for (const dir of visited) cache.set(dir, cached);
      return cached;
    }
    visited.push(cur);
    const pkgJson = path.join(cur, PACKAGE_MANIFEST_FILENAME);

    if (fs.existsSync(pkgJson)) {
      let pkgLabel = path.relative(rootDir, cur).replace(/\\/g, '/') || path.basename(rootDir);

      try {
        const raw: unknown = JSON.parse(fs.readFileSync(pkgJson, 'utf8'));
        if (typeof raw === 'object' && raw !== null && 'name' in raw && typeof raw.name === 'string' && raw.name) {
          pkgLabel = raw.name;
        }
      } catch (err) {
        // rfc-allow: invalid package.json falls back to directory label
        void err;
      }

      const info: PackageOwnerInfo = { pkgKey: cur, pkgLabel };
      for (const dir of visited) cache.set(dir, info);
      return info;
    }

    if (cur === rootDir) break;
    cur = path.dirname(cur);
  }

  const fallback: PackageOwnerInfo = { pkgKey: rootDir, pkgLabel: path.basename(rootDir) };
  for (const dir of visited) cache.set(dir, fallback);
  return fallback;
};
