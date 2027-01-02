import type * as TsModule from 'typescript';
import type { DiscoveredFrozenEnum, ParsedSourceFile } from './types.ts';

const RULE_ID = 'RFC-001-TOTAL-COUPLED-REGISTRIES';

const getLine = (sf: TsModule.SourceFile, node: TsModule.Node): number =>
  sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;

const isInsideFrozenEnumDecl = (ts: typeof TsModule, node: TsModule.Node, enumObjNames: ReadonlySet<string>): boolean => {
  let cur: TsModule.Node | undefined = node;
  while (cur) {
    if (ts.isVariableDeclaration(cur) && ts.isIdentifier(cur.name) && enumObjNames.has(cur.name.text)) return true;
    cur = cur.parent;
  }
  return false;
};

const unwrapRecordKeyType = (ts: typeof TsModule, typeNode: TsModule.TypeNode | undefined): string | null => {
  if (!typeNode || !ts.isTypeReferenceNode(typeNode) || !ts.isIdentifier(typeNode.typeName)) return null;
  if (typeNode.typeName.text === 'Readonly' && typeNode.typeArguments?.[0]) {
    return unwrapRecordKeyType(ts, typeNode.typeArguments[0]);
  }
  if (typeNode.typeName.text !== 'Record') return null;
  const keyType = typeNode.typeArguments?.[0];
  if (keyType && ts.isTypeReferenceNode(keyType) && ts.isIdentifier(keyType.typeName)) {
    return keyType.typeName.text;
  }
  return null;
};

const resolveContextualRecordKeyType = (ts: typeof TsModule, obj: TsModule.ObjectLiteralExpression): string | null => {
  let cur: TsModule.Node = obj;
  while (cur.parent && ts.isParenthesizedExpression(cur.parent)) cur = cur.parent;

  const parent = cur.parent;
  if (!parent) return null;

  if (ts.isAsExpression(parent) || ts.isSatisfiesExpression(parent)) return unwrapRecordKeyType(ts, parent.type);
  if (ts.isVariableDeclaration(parent) || ts.isParameter(parent) || ts.isPropertyDeclaration(parent)) {
    return unwrapRecordKeyType(ts, parent.type);
  }
  return null;
};

const collectBarePropertyKeys = (
  ts: typeof TsModule,
  obj: TsModule.ObjectLiteralExpression,
): Array<{ text: string; node: TsModule.Node }> => {
  const keys: Array<{ text: string; node: TsModule.Node }> = [];
  for (const prop of obj.properties) {
    if (!ts.isPropertyAssignment(prop)) continue;
    if (ts.isStringLiteral(prop.name) || ts.isNoSubstitutionTemplateLiteral(prop.name) || ts.isIdentifier(prop.name)) {
      keys.push({ text: prop.name.text, node: prop.name });
    }
  }
  return keys;
};

const collectFileIdentifiers = (ts: typeof TsModule, sf: TsModule.SourceFile): Set<string> => {
  const ids = new Set<string>();
  const visit = (node: TsModule.Node): void => {
    if (ts.isIdentifier(node)) ids.add(node.text);
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return ids;
};

/**
 * Flags bare string/identifier property keys in `Record<ClosedEnum, T>` and object literals
 * when the key matches an active `ClosedEnum` member, requiring computed `[ENUM.KEY]` keys.
 */
export const checkComputedEnumKeys = (
  ts: typeof TsModule,
  files: readonly ParsedSourceFile[],
  frozenEnums: readonly DiscoveredFrozenEnum[],
): string[] => {
  if (frozenEnums.length === 0) return [];
  const enumObjNames = new Set(frozenEnums.map((e) => e.objName));
  const byDerivedType = new Map<string, DiscoveredFrozenEnum[]>();
  for (const e of frozenEnums) {
    for (const t of e.derivedTypeNames) {
      const list = byDerivedType.get(t) ?? [];
      list.push(e);
      byDerivedType.set(t, list);
    }
  }

  const hits: string[] = [];
  for (const file of files) {
    const fileIds = collectFileIdentifiers(ts, file.sf);
    const visit = (node: TsModule.Node): void => {
      if (ts.isObjectLiteralExpression(node) && !isInsideFrozenEnumDecl(ts, node, enumObjNames)) {
        const bareKeys = collectBarePropertyKeys(ts, node);
        if (bareKeys.length > 0) {
          const recordKeyType = resolveContextualRecordKeyType(ts, node);
          const contextualEnums = recordKeyType ? (byDerivedType.get(recordKeyType) ?? []) : [];
          const targetEnums = contextualEnums.length > 0
            ? contextualEnums
            : frozenEnums.filter((e) => {
                const refsEnum = fileIds.has(e.objName) || e.derivedTypeNames.some((t) => fileIds.has(t));
                const matchCount = bareKeys.filter((k) => e.keyByValue.has(k.text)).length;
                return refsEnum && matchCount >= 2;
              });

          for (const e of targetEnums) {
            for (const k of bareKeys) {
              const enumKey = e.keyByValue.get(k.text);
              if (!enumKey) continue;
              hits.push(
                `${file.relPath}:${getLine(file.sf, k.node)}: [${RULE_ID}] Bare property key "${k.text}" matches closed enum "${e.objName}"; use computed key [${e.objName}.${enumKey}] instead.`,
              );
            }
          }
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(file.sf);
  }
  return hits;
};
