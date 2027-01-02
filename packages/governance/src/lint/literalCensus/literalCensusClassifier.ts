import type * as TsModule from 'typescript';
import {
  isDiagnosticLogMessage,
  isUntypedDiscriminantOrKey,
} from './literalCensusScatterPredicates.ts';
import {
  isInfraOrRuntimeLiteral,
  isLanguagePrimitive,
  isProtocolTransport,
  isStructuralOrSsot,
  isUiDomInteraction,
} from './literalCensusBoundaryPredicates.ts';
import {
  LITERAL_CENSUS_CLASS,
  LITERAL_CENSUS_CLASSES,
  TEMPLATE_CENSUS_CLASS,
  type LiteralCensusClass,
} from './literalCensusEnums.ts';
import { classifyTemplateExpression, extractTemplateSkeleton } from './literalCensusTemplateClassifier.ts';
import { detectPredicateFramedHit } from './literalCensusSignalAnalyzer.ts';
import type {
  ClassifiedLiteralRecord,
  ClassifiedTemplateRecord,
  FileLiteralCensusResult,
  PredicateFramedHit,
} from './types.ts';

/** Creates a zero-initialized mutable count map for all 8 `LITERAL_CENSUS_CLASS` buckets. */
export const createEmptyClassCounts = (): Record<LiteralCensusClass, number> => ({
  [LITERAL_CENSUS_CLASS.STRUCTURAL_OR_SSOT]: 0,
  [LITERAL_CENSUS_CLASS.LANGUAGE_PRIMITIVE]: 0,
  [LITERAL_CENSUS_CLASS.PROTOCOL_TRANSPORT]: 0,
  [LITERAL_CENSUS_CLASS.UI_DOM_INTERACTION]: 0,
  [LITERAL_CENSUS_CLASS.INFRA_OR_RUNTIME_LITERAL]: 0,
  [LITERAL_CENSUS_CLASS.UNTYPED_DISCRIMINANT_OR_KEY]: 0,
  [LITERAL_CENSUS_CLASS.MAGIC_NUMERIC_CONFIG]: 0,
  [LITERAL_CENSUS_CLASS.DIAGNOSTIC_LOG_MESSAGE]: 0,
  [LITERAL_CENSUS_CLASS.UNCLASSIFIED_RESIDUAL]: 0,
});

/**
 * Classifies one `StringLiteral`, `NoSubstitutionTemplateLiteral`, or `NumericLiteral` AST node
 * using strict 8-class precedence with zero silent drops.
 */
export const classifyLiteralNode = (
  ts: typeof TsModule,
  node: TsModule.StringLiteral | TsModule.NoSubstitutionTemplateLiteral | TsModule.NumericLiteral,
): LiteralCensusClass => {
  const rawValue = node.text;
  if (isStructuralOrSsot(ts, node)) return LITERAL_CENSUS_CLASS.STRUCTURAL_OR_SSOT;
  if (isLanguagePrimitive(ts, node, rawValue)) return LITERAL_CENSUS_CLASS.LANGUAGE_PRIMITIVE;
  if (isProtocolTransport(ts, node, rawValue)) return LITERAL_CENSUS_CLASS.PROTOCOL_TRANSPORT;

  if (isUiDomInteraction(ts, node, rawValue)) return LITERAL_CENSUS_CLASS.UI_DOM_INTERACTION;
  if (isInfraOrRuntimeLiteral(ts, node, rawValue)) return LITERAL_CENSUS_CLASS.INFRA_OR_RUNTIME_LITERAL;
  if (isUntypedDiscriminantOrKey(ts, node, rawValue)) return LITERAL_CENSUS_CLASS.UNTYPED_DISCRIMINANT_OR_KEY;
  if (ts.isNumericLiteral(node)) return LITERAL_CENSUS_CLASS.MAGIC_NUMERIC_CONFIG;

  if (isDiagnosticLogMessage(ts, node, rawValue)) return LITERAL_CENSUS_CLASS.DIAGNOSTIC_LOG_MESSAGE;
  return LITERAL_CENSUS_CLASS.UNCLASSIFIED_RESIDUAL;
};

/** Walks a TypeScript `SourceFile` and classifies 100% of literal nodes plus `TemplateExpression` count. */
export const collectFileLiterals = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  relPath: string,
): FileLiteralCensusResult => {
  const classCounts = createEmptyClassCounts();
  const records: ClassifiedLiteralRecord[] = [];
  const templateRecords: ClassifiedTemplateRecord[] = [];
  const predicateFramedHits: PredicateFramedHit[] = [];

  let totalLiterals = 0;
  let templateExpressionCount = 0;
  let structuredTemplateCount = 0;
  let templateProseOrGlueCount = 0;

  const visit = (node: TsModule.Node): void => {
    if (ts.isCallExpression(node)) {
      const hit = detectPredicateFramedHit(ts, sf, node, relPath);
      if (hit) predicateFramedHits.push(hit);
    }

    if (ts.isTemplateExpression(node)) {
      templateExpressionCount += 1;
      const templateClass = classifyTemplateExpression(node);
      const { skeleton, headPrefix } = extractTemplateSkeleton(node);
      const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf));

      if (templateClass === TEMPLATE_CENSUS_CLASS.STRUCTURED_TEMPLATE_CANDIDATE) {
        structuredTemplateCount += 1;
      } else {
        templateProseOrGlueCount += 1;
      }

      templateRecords.push({
        templateClass,
        skeleton,
        headPrefix,
        file: relPath,
        line: line + 1,
      });
    } else if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isNumericLiteral(node)) {
      const literalClass = classifyLiteralNode(ts, node);
      const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
      classCounts[literalClass] += 1;
      totalLiterals += 1;
      records.push({
        literalClass,
        value: node.text,
        file: relPath,
        line: line + 1,
      });
    }
    ts.forEachChild(node, visit);
  };

  visit(sf);
  return {
    file: relPath,
    totalLiterals,
    templateExpressionCount,
    structuredTemplateCount,
    templateProseOrGlueCount,
    classCounts,
    records,
    templateRecords,
    predicateFramedHits,
  };
};

/** Verifies that the sum of all 8 class counts equals `totalLiterals`. */
export const sumClassCounts = (counts: Readonly<Record<LiteralCensusClass, number>>): number =>
  LITERAL_CENSUS_CLASSES.reduce((acc, cls) => acc + counts[cls], 0);
