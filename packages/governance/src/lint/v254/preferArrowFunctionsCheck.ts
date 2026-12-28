import type * as TsModule from 'typescript';
import type { ResolvedLintFunctionsConfig } from '#config/types/lintPolicy.ts';
import { isAllowedLintFile } from '#lint/lintPathUtils.ts';
import { createContinuousQuantizer } from '@build-once-spa/math/quantize';
import { isLineAllowed, matchesGlobPatterns } from '#rfc/rfcRuleMatcher.ts';

const RULE_ID = 'RFC-001-PREFER-ARROW-FUNCTIONS';

/** Discrete cumulative enforcement tiers mapped from `lint.functions.strictness` (`0..1`). */
export type ArrowEnforcementTier =
  | 'advisory'
  | 'expressions'
  | 'internal-declarations'
  | 'exported-declarations'
  | 'strict-explicit-this';

const ARROW_STRICTNESS_QUANTIZER = createContinuousQuantizer<ArrowEnforcementTier>({
  domain: [0, 1],
  bands: [
    { upTo: 0.249999, value: 'advisory' },
    { upTo: 0.499999, value: 'expressions' },
    { upTo: 0.749999, value: 'internal-declarations' },
    { upTo: 0.999999, value: 'exported-declarations' },
    { upTo: 1, value: 'strict-explicit-this' },
  ],
});

/** Resolves the cumulative active enforcement tiers for a continuous `0..1` strictness value. */
export const resolveArrowStrictnessTiers = (strictness: number): ReadonlySet<ArrowEnforcementTier> =>
  new Set(ARROW_STRICTNESS_QUANTIZER.resolveCumulative(strictness));

const collectOverloadedFunctionNames = (ts: typeof TsModule, sf: TsModule.SourceFile): ReadonlySet<string> => {
  const counts = new Map<string, { signatures: number }>();

  for (const stmt of sf.statements) {
    if (!ts.isFunctionDeclaration(stmt) || !stmt.name) continue;
    const prev = counts.get(stmt.name.text) ?? { signatures: 0 };
    if (stmt.body === undefined) prev.signatures += 1;
    counts.set(stmt.name.text, prev);
  }

  return new Set([...counts.entries()].filter(([, v]) => v.signatures > 0).map(([k]) => k));
};

const hasExplicitThisParam = (ts: typeof TsModule, fn: TsModule.FunctionDeclaration | TsModule.FunctionExpression): boolean =>
  fn.parameters.some((param) => ts.isIdentifier(param.name) && param.name.text === 'this');

const hasAssertsPredicate = (ts: typeof TsModule, fn: TsModule.FunctionDeclaration | TsModule.FunctionExpression): boolean =>
  Boolean(fn.type && ts.isTypePredicateNode(fn.type) && fn.type.assertsModifier);

const isExportedDeclaration = (ts: typeof TsModule, decl: TsModule.FunctionDeclaration): boolean =>
  Boolean(
    ts.canHaveModifiers(decl) &&
      ts.getModifiers(decl)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword || m.kind === ts.SyntaxKind.DefaultKeyword),
  );

/**
 * Checks a non-test TypeScript file for standard `function` declarations/expressions
 * according to continuous `strictness` (`0..1`) and explicit structural exceptions.
 */
export const checkPreferArrowFunctions = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  text: string,
  relPath: string,
  policy: ResolvedLintFunctionsConfig,
  isNewFile?: boolean,
): string[] => {
  if (policy.mode === 'off') return [];
  const allowedFiles = new Set(policy.allowedFiles);
  if (isAllowedLintFile(relPath, allowedFiles)) return [];
  if (
    policy.allowedCases.legacyCompatGlobs.length > 0 &&
    matchesGlobPatterns(relPath, policy.allowedCases.legacyCompatGlobs)
  ) {
    return [];
  }

  const normRel = relPath.replace(/\\/g, '/');
  const isTargetNewFile =
    isNewFile ??
    (policy.newFiles !== undefined &&
      policy.newFiles.some((entry) => entry.replace(/\\/g, '/').replace(/^\.\//, '') === normRel));
  const effectiveStrictness =
    isTargetNewFile && policy.newFilesStrictness !== undefined
      ? Math.max(policy.strictness, policy.newFilesStrictness)
      : policy.strictness;

  const tiers = resolveArrowStrictnessTiers(effectiveStrictness);
  if (tiers.size === 1 && tiers.has('advisory')) return [];

  const lines = text.split('\n');
  const overloadedNames = collectOverloadedFunctionNames(ts, sf);
  const hits: string[] = [];

  const visit = (node: TsModule.Node): void => {
    const lineNum = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
    const allowedByComment = isLineAllowed(RULE_ID, lines[lineNum - 2]);

    if (!allowedByComment && ts.isMethodDeclaration(node) && !policy.allowedCases.classMethods) {
      if (node.parent && ts.isClassLike(node.parent)) {
        hits.push(`${relPath}:${lineNum}: class method violates strict classMethods=false policy (${RULE_ID})`);
      }
    }

    if (!allowedByComment && (ts.isFunctionExpression(node) || ts.isFunctionDeclaration(node))) {
      const explicitThis = hasExplicitThisParam(ts, node);
      const isGenerator = Boolean(node.asteriskToken);
      const isAsserts = hasAssertsPredicate(ts, node);
      const isOverloadOrImpl =
        ts.isFunctionDeclaration(node) &&
        (node.body === undefined || (node.name !== undefined && overloadedNames.has(node.name.text)));

      const exemptByCase =
        (policy.allowedCases.generators && isGenerator) ||
        (policy.allowedCases.overloads && isOverloadOrImpl) ||
        (policy.allowedCases.assertsPredicates && isAsserts) ||
        (policy.allowedCases.explicitThisParam && explicitThis && !tiers.has('strict-explicit-this'));

      if (!exemptByCase) {
        if (ts.isFunctionExpression(node) && tiers.has('expressions')) {
          hits.push(
            `${relPath}:${lineNum}: prefer lexical arrow function over function expression (strictness=${effectiveStrictness}; ${RULE_ID})`,
          );
        } else if (ts.isFunctionDeclaration(node)) {
          const exported = isExportedDeclaration(ts, node);
          const trigger = exported ? tiers.has('exported-declarations') : tiers.has('internal-declarations');
          if (trigger) {
            hits.push(
              `${relPath}:${lineNum}: prefer \`const fn = (...) => ...\` over function declaration (strictness=${effectiveStrictness}; ${RULE_ID})`,
            );
          }
        }
      }
    }

    ts.forEachChild(node, visit);
  };

  visit(sf);
  return hits;
};
