import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';
import { isLineAllowed } from '#rfc/rfcRuleMatcher.ts';
import { collectTsFiles, isAllowedLintFile, isTestFileName } from '../lintPathUtils.ts';

/** Options controlling repo paths exempted from SPA topology import-boundary checks. */
export interface SpaImportBoundaryOptions {
  readonly skipDirs: ReadonlySet<string>;
  readonly allowedFiles: ReadonlySet<string>;
  readonly allowedDirs: ReadonlySet<string>;
}

interface LayerRef { readonly layer: string; readonly scope: string; }

type LayerTarget = LayerRef | 'main' | 'index' | null;

const BOUNDARY_RULE = 'RFC-001-SPA-LAYER-BOUNDARIES';
const LAYER_RANK: Readonly<Record<string, number>> = {
  shared: 0,
  components: 1,
  features: 2,
  routes: 3,
  app: 4,
};

const normalizeRel = (rel: string): string => {
  return rel.replace(/\\/g, '/').replace(/^\.\//, '');
};

const isUnderAllowedDir = (rel: string, allowedDirs: ReadonlySet<string>): boolean => {
  return [...allowedDirs].some((dir) => rel === dir || rel.startsWith(`${dir}/`));
};

const isTestPath = (rel: string): boolean => {
  const parts = rel.split('/');
  return isTestFileName(parts.at(-1) ?? '') || parts.includes('__tests__') || parts.includes('__fixtures__') || parts.includes('tests');
};

const classifyLayer = (relToRoot: string): LayerTarget => {
  if (relToRoot === 'main.ts') return 'main';
  if (relToRoot === 'index.ts') return 'index';
  const [layer, scope] = relToRoot.split('/');
  if (!layer || LAYER_RANK[layer] === undefined) return null;
  return { layer, scope: scope ?? '' };
};

const resolveCandidate = (rel: string, absRoot: string): string => {
  const stripped = rel.replace(/\.(?:m?js)$/, '');
  const candidates = rel.endsWith('.ts') ? [rel] : [
    rel,
    `${rel}.ts`,
    `${stripped}.ts`,
    `${rel}/index.ts`,
  ];
  const found = candidates.find((c) => fs.existsSync(path.join(absRoot, c)) && fs.statSync(path.join(absRoot, c)).isFile());
  return normalizeRel(found ?? rel);
};

const resolveTarget = (specifier: string, sourceRel: string, absRoot: string): string | null => {
  if (!specifier.startsWith('./') && !specifier.startsWith('../')) return null;
  const joined = path.posix.normalize(path.posix.join(path.posix.dirname(sourceRel), specifier));
  if (joined === '..' || joined.startsWith('../')) return null;
  return resolveCandidate(joined, absRoot);
};

const collectImportSpecifiers = (ts: typeof TsModule, sf: TsModule.SourceFile): Array<{ readonly specifier: string; readonly line: number }> => {
  const specs: Array<{ readonly specifier: string; readonly line: number }> = [];

  const add = (lit: TsModule.StringLiteralLike): void => {
    specs.push({ specifier: lit.text, line: sf.getLineAndCharacterOfPosition(lit.getStart(sf)).line + 1 });
  };

  const visit = (node: TsModule.Node): void => {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
      add(node.moduleSpecifier);
    } else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      const arg = node.arguments[0];
      if (arg && (ts.isStringLiteral(arg) || ts.isNoSubstitutionTemplateLiteral(arg))) add(arg);
    }
    ts.forEachChild(node, visit);
  };

  visit(sf);
  return specs;
};

const isFeatureFacade = (targetRel: string, scope: string): boolean => {
  return targetRel === `features/${scope}` || targetRel === `features/${scope}/index.ts`;
};

const classifyBoundaryViolation = (source: LayerRef, target: LayerRef, targetRel: string, specifier: string): string | null => {
  const srcRank = LAYER_RANK[source.layer] ?? 0;
  const tgtRank = LAYER_RANK[target.layer] ?? 0;

  if (source.layer === 'routes' && target.layer === 'routes' && source.scope !== target.scope) {
    return `route-to-route import "${specifier}" is forbidden; compose routes in app/ (${BOUNDARY_RULE})`;
  }
  if (source.layer === 'features' && target.layer === 'features' && source.scope !== target.scope && !isFeatureFacade(targetRel, target.scope)) {
    return `deep cross-feature import "${specifier}" must use features/${target.scope}/index.ts (${BOUNDARY_RULE})`;
  }

  if (tgtRank > srcRank) {
    return `upward layer import "${specifier}" from ${source.layer}/ to ${target.layer}/ (${BOUNDARY_RULE})`;
  }
  if (target.layer === 'features' && target.scope.length > 0 && !(source.layer === 'features' && source.scope === target.scope) && !isFeatureFacade(targetRel, target.scope)) {
    return `deep feature import "${specifier}" must use features/${target.scope}/index.ts (${BOUNDARY_RULE})`;
  }
  return null;
};

/** Checks relative TS imports against the app → routes → features → components → shared matrix. */
export const checkSpaImportBoundaries = (ts: typeof TsModule, rootDir: string, rootRel: string, options: SpaImportBoundaryOptions): string[] => {
  const absRoot = path.join(rootDir, rootRel);
  if (!fs.existsSync(absRoot) || !fs.statSync(absRoot).isDirectory()) return [];
  const hits: string[] = [];
  const files = collectTsFiles(absRoot, options.skipDirs).sort();

  for (const filePath of files) {
    const repoRel = normalizeRel(path.relative(rootDir, filePath));
    if (isAllowedLintFile(repoRel, options.allowedFiles) || isUnderAllowedDir(repoRel, options.allowedDirs)) continue;
    const relToRoot = normalizeRel(path.relative(absRoot, filePath));
    if (isTestPath(relToRoot)) continue;
    const source = classifyLayer(relToRoot);
    if (source === null || source === 'index') continue;

    const text = fs.readFileSync(filePath, 'utf8');
    const lines = text.split('\n');
    const sf = ts.createSourceFile(filePath, text, ts.ScriptTarget.Latest, true);

    for (const { specifier, line } of collectImportSpecifiers(ts, sf)) {
      if (isLineAllowed(BOUNDARY_RULE, lines[line - 2])) continue;
      const targetRel = resolveTarget(specifier, relToRoot, absRoot);
      if (targetRel === null) continue;

      const target = classifyLayer(targetRel);
      if (source === 'main') {
        if (target === null || typeof target === 'string' || target.layer !== 'app') {
          hits.push(`${repoRel}:${line}: main.ts may import only app/ modules (${BOUNDARY_RULE})`);
        }
        continue;
      }

      if (target === null || typeof target === 'string') continue;
      const message = classifyBoundaryViolation(source, target, targetRel, specifier);
      if (message) hits.push(`${repoRel}:${line}: ${message}`);
    }
  }
  return hits;
};
