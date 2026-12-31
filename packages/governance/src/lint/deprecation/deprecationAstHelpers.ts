import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';

interface DeprecatedExportEntry {
  readonly symbol: string;
  readonly line: number;
  readonly tagText: string;
}

const hasExportModifier = (ts: typeof TsModule, node: TsModule.Node): boolean => {
  if (!ts.canHaveModifiers(node)) return false;
  const modifiers = ts.getModifiers(node);
  return Boolean(modifiers?.some((mod) => mod.kind === ts.SyntaxKind.ExportKeyword));
};

const getDeprecatedTagText = (ts: typeof TsModule, node: TsModule.Node): string | null => {
  const tags = ts.getJSDocTags(node);
  const depTag = tags.find((tag) => tag.tagName.text === 'deprecated');
  if (!depTag) return null;

  const commentText = ts.getTextOfJSDocComment(depTag.comment) ?? '';
  if (commentText.trim().length > 0) return commentText.trim();

  const parent = depTag.parent;
  if (ts.isJSDoc(parent)) {
    const fullText = ts.getTextOfJSDocComment(parent.comment) ?? '';
    return fullText.trim();
  }
  return '';
};

const getLineNumber = (ts: typeof TsModule, sf: TsModule.SourceFile, node: TsModule.Node): number =>
  ts.getLineAndCharacterOfPosition(sf, node.getStart(sf)).line + 1;

const collectStatementSymbolNames = (ts: typeof TsModule, stmt: TsModule.Statement): readonly string[] => {
  if (
    ts.isFunctionDeclaration(stmt) ||
    ts.isClassDeclaration(stmt) ||
    ts.isInterfaceDeclaration(stmt) ||
    ts.isTypeAliasDeclaration(stmt) ||
    ts.isEnumDeclaration(stmt)
  ) {
    return stmt.name ? [stmt.name.text] : ['default'];
  }
  if (ts.isVariableStatement(stmt)) {
    const names: string[] = [];
    for (const decl of stmt.declarationList.declarations) {
      if (ts.isIdentifier(decl.name)) names.push(decl.name.text);
    }
    return names;
  }
  return [];
};

/** Extracts all top-level exported declarations carrying a `@deprecated` JSDoc tag. */
export const collectDeprecatedExports = (ts: typeof TsModule, sf: TsModule.SourceFile): readonly DeprecatedExportEntry[] => {
  const entries: DeprecatedExportEntry[] = [];

  for (const stmt of sf.statements) {
    if (!hasExportModifier(ts, stmt)) continue;
    const tagText = getDeprecatedTagText(ts, stmt);
    if (tagText === null) continue;

    const line = getLineNumber(ts, sf, stmt);
    for (const symbol of collectStatementSymbolNames(ts, stmt)) {
      entries.push({ symbol, line, tagText });
    }
  }

  return entries;
};

const resolveRelativeTsImport = (fromFile: string, specifier: string): string | null => {
  if (!specifier.startsWith('.')) return null;

  const baseDir = path.dirname(fromFile);
  const rawTarget = path.resolve(baseDir, specifier);
  const candidates = [rawTarget];

  if (rawTarget.endsWith('.js')) {
    candidates.push(`${rawTarget.slice(0, -3)}.ts`, `${rawTarget.slice(0, -3)}.tsx`);
  } else if (rawTarget.endsWith('.jsx')) {
    candidates.push(`${rawTarget.slice(0, -4)}.tsx`, `${rawTarget.slice(0, -4)}.ts`);
  } else if (!rawTarget.endsWith('.ts') && !rawTarget.endsWith('.tsx')) {
    candidates.push(`${rawTarget}.ts`, `${rawTarget}.tsx`, path.join(rawTarget, 'index.ts'), path.join(rawTarget, 'index.tsx'));
  }

  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return path.resolve(candidate);
    }
  }
  return null;
};

/** Collects imported symbol names paired with their resolved local file path. */
export const collectLocalImports = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  filePath: string,
): readonly { readonly targetFile: string; readonly symbol: string; readonly line: number }[] => {
  const imports: { readonly targetFile: string; readonly symbol: string; readonly line: number }[] = [];

  for (const stmt of sf.statements) {
    if (!ts.isImportDeclaration(stmt) || !ts.isStringLiteral(stmt.moduleSpecifier)) continue;
    const targetFile = resolveRelativeTsImport(filePath, stmt.moduleSpecifier.text);
    if (!targetFile) continue;

    const clause = stmt.importClause;
    if (!clause) continue;
    const line = getLineNumber(ts, sf, stmt);

    if (clause.name) {
      imports.push({ targetFile, symbol: 'default', line });
    }
    if (clause.namedBindings && ts.isNamedImports(clause.namedBindings)) {
      for (const el of clause.namedBindings.elements) {
        const importedName = el.propertyName ? el.propertyName.text : el.name.text;
        imports.push({ targetFile, symbol: importedName, line });
      }
    }
  }

  return imports;
};
