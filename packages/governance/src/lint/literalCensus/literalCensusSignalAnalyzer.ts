import type * as TsModule from 'typescript';
import { isStructuralOrSsot } from './literalCensusBoundaryPredicates.ts';
import type {
  ClassifiedLiteralRecord,
  DelimitedStemCluster,
  LiteralOccurrenceSample,
  PredicateFramedHit,
} from './types.ts';

const DELIMITED_DOT_RE = /^\.[a-z0-9_-]+\.?$/i;
const DOUBLE_UNDERSCORE_RE = /^__[a-z0-9_-]+__$/i;
const SYMMETRIC_DELIM_RE = /^([._:/[\]-])[a-z0-9_-]+\1$/i;
const COMPOUND_EXT_RE = /^\.[a-z0-9_-]+\.(?:[cm]?[jt]sx?|d\.ts)$/i;
const TRAILING_CODE_EXT_RE = /\.(?:[cm]?[jt]sx?|d\.ts)$/i;
const EDGE_DELIM_RE = /^[._:/[\]-]+|[._:/[\]-]+$/g;

const FRAMED_PREDICATE_LITERAL_RE =
  /^\.[a-z0-9_.-]+\.?$|^__[a-z0-9_-]+__$|^([._:/[\]-])[a-z0-9_-]+\1$|^(?:Bearer|Basic|Token)\s+$|^https?:\/\/$|^\[(?:data|aria)-|^[.#][a-zA-Z][\w-]*|[#:]$/i;
const PATH_HELPER_FN_RE = /^(?:is|has|should)[A-Z].*(?:Path|File|Dir|Ext)/;
const toPredicateMethod = (name: string): PredicateFramedHit['method'] | undefined =>
  name === 'includes' || name === 'endsWith' || name === 'startsWith' ? name : undefined;

/** Normalizes a delimited/extension literal into its bare stem, or returns `undefined` if not delimited. */
const normalizeDelimitedStem = (rawValue: string): string | undefined => {
  const isDelimited =
    DELIMITED_DOT_RE.test(rawValue) ||
    DOUBLE_UNDERSCORE_RE.test(rawValue) ||
    SYMMETRIC_DELIM_RE.test(rawValue) ||
    COMPOUND_EXT_RE.test(rawValue);
  if (!isDelimited) return undefined;

  const withoutExt = COMPOUND_EXT_RE.test(rawValue) ? rawValue.replace(TRAILING_CODE_EXT_RE, '') : rawValue;
  const stem = withoutExt.replace(EDGE_DELIM_RE, '').toLowerCase();
  return stem.length > 0 ? stem : undefined;
};

/** Groups delimited/extension literal variants sharing a normalized stem (`variants >= 2` or `files >= 2`). */
export const clusterDelimitedStems = (
  records: readonly ClassifiedLiteralRecord[],
  topLimit: number,
): DelimitedStemCluster[] => {
  const map = new Map<
    string,
    { variants: Set<string>; occurrences: number; files: Set<string>; sample: LiteralOccurrenceSample }
  >();

  for (const rec of records) {
    const stem = normalizeDelimitedStem(rec.value);
    if (!stem) continue;

    const existing = map.get(stem);
    if (existing) {
      existing.variants.add(rec.value);
      existing.occurrences += 1;
      existing.files.add(rec.file);
    } else {
      map.set(stem, {
        variants: new Set([rec.value]),
        occurrences: 1,
        files: new Set([rec.file]),
        sample: { file: rec.file, line: rec.line },
      });
    }
  }

  return [...map.entries()]
    .filter(([, entry]) => entry.variants.size >= 2 || entry.files.size >= 2)
    .sort((a, b) => b[1].variants.size - a[1].variants.size || b[1].occurrences - a[1].occurrences || a[0].localeCompare(b[0]))
    .slice(0, topLimit)
    .map(([stem, entry]) => ({
      stem,
      variants: [...entry.variants].sort(),
      occurrences: entry.occurrences,
      fileCount: entry.files.size,
      sample: entry.sample,
    }));
};

const isInsidePurePathHelper = (ts: typeof TsModule, node: TsModule.Node): boolean => {
  let cur: TsModule.Node | undefined = node.parent;
  while (cur) {
    if (ts.isFunctionDeclaration(cur) && cur.name && PATH_HELPER_FN_RE.test(cur.name.text)) return true;
    if (ts.isVariableDeclaration(cur) && ts.isIdentifier(cur.name) && PATH_HELPER_FN_RE.test(cur.name.text)) return true;
    if (ts.isSourceFile(cur)) break;
    cur = cur.parent;
  }
  return false;
};

/** Detects `.includes(...)`, `.endsWith(...)`, or `.startsWith(...)` calls with raw framed/delimited literal args. */
export const detectPredicateFramedHit = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  node: TsModule.CallExpression,
  relPath: string,
): PredicateFramedHit | undefined => {
  if (!ts.isPropertyAccessExpression(node.expression)) return undefined;
  const method = toPredicateMethod(node.expression.name.text);
  if (!method) return undefined;

  const arg0 = node.arguments[0];
  if (!arg0 || (!ts.isStringLiteral(arg0) && !ts.isNoSubstitutionTemplateLiteral(arg0))) return undefined;
  if (!FRAMED_PREDICATE_LITERAL_RE.test(arg0.text)) return undefined;
  if (isStructuralOrSsot(ts, arg0) || isInsidePurePathHelper(ts, node)) return undefined;

  const { line } = sf.getLineAndCharacterOfPosition(arg0.getStart(sf));
  return {
    file: relPath,
    line: line + 1,
    method,
    literal: arg0.text,
  };
};
