import { DTS_EXTENSION } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';
import { isLineAllowed, matchesGlobPatterns } from '#rfc/rfcRuleEvaluator.ts';
import { isAllowedLintFile, isTestFileName } from '../lintPathUtils.ts';

/** Options for verifying `process.env` reads and repo defaults stay confined to composition roots. */
export interface CompositionRootCheckOptions {
  readonly compositionRootGlobs?: readonly string[];
  readonly envAllowedGlobs?: readonly string[];
  readonly forbiddenRepoPatterns?: readonly string[];
  readonly allowedFiles?: ReadonlySet<string>;
}

const RULE_ID = 'RFC-004-COMPOSITION-ROOT-DEFAULTS';

const DEFAULT_ENV_ALLOWED_GLOBS: readonly string[] = [
  '**/config/**', '**/cli/**', '**/env/**', '**/defaults.ts', '**/*.config.ts', '**/main.ts',
];

const DEFAULT_COMPOSITION_ROOT_GLOBS: readonly string[] = [
  '**/config/defaults.ts', '**/defaults.ts', '**/config/**', '**/*.config.ts', '**/scaffolds/defaults.ts',
];

const DEFAULT_FORBIDDEN_REPO_PATTERNS: readonly string[] = [
  // rfc-allow RFC-004-COMPOSITION-ROOT-DEFAULTS: canonical default forbidden repo-slug pattern
  'bbcawodu/engineering-rfcs',
  // rfc-allow RFC-004-COMPOSITION-ROOT-DEFAULTS: canonical default forbidden repo-slug pattern
  'build-once-spa/Build-Once-SPA-Platform',
];

const isTestPath = (relPath: string): boolean => {
  const base = path.basename(relPath);

  return (
    isTestFileName(base) ||
    relPath.startsWith('__tests__/') ||
    relPath.includes('/__tests__/') ||
    relPath.startsWith('tests/') ||
    relPath.includes('/tests/')
  );
};

const isProcessEnvAccess = (ts: typeof TsModule, node: TsModule.Node): boolean => {
  if (
    ts.isPropertyAccessExpression(node) &&
    ts.isIdentifier(node.expression) &&
    node.expression.text === 'process' &&
    node.name.text === 'env'
  ) {
    return true;
  }

  return (
    ts.isElementAccessExpression(node) &&
    ts.isIdentifier(node.expression) &&
    node.expression.text === 'process' &&
    ts.isStringLiteral(node.argumentExpression) &&
    node.argumentExpression.text === 'env'
  );
};

const isTextLiteralNode = (ts: typeof TsModule, node: TsModule.Node): boolean => {
  return (
    ts.isStringLiteral(node) ||
    ts.isNoSubstitutionTemplateLiteral(node) ||
    ts.isTemplateHead(node) ||
    ts.isTemplateMiddle(node) ||
    ts.isTemplateTail(node)
  );
};

const scanCompositionFile = (
  ts: typeof TsModule,
  filePath: string,
  relPath: string,
  checkEnv: boolean,
  checkRepoPatterns: boolean,
  forbiddenPatterns: readonly string[],
  hits: string[],
): void => {
  const text = fs.readFileSync(filePath, 'utf8');
  const lines = text.split('\n');
  const sf = ts.createSourceFile(filePath, text, ts.ScriptTarget.Latest, true);

  const visit = (node: TsModule.Node): void => {
    const baseLine = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
    const prevLine = baseLine > 1 ? lines[baseLine - 2] : undefined;

    if (checkEnv && isProcessEnvAccess(ts, node) && !isLineAllowed(RULE_ID, prevLine)) {
      hits.push(`${relPath}:${baseLine}: direct process.env read outside composition-root/config modules (${RULE_ID})`);
    }

    if (checkRepoPatterns && isTextLiteralNode(ts, node)) {
      const chunks = node.getText(sf).split('\n');

      for (let i = 0; i < chunks.length; i += 1) {
        const chunkLower = (chunks[i] ?? '').toLowerCase();
        const exactLine = baseLine + i;
        const chunkPrev = exactLine > 1 ? lines[exactLine - 2] : undefined;
        if (isLineAllowed(RULE_ID, chunkPrev)) continue;

        const hitPattern = forbiddenPatterns.find((pat) => chunkLower.includes(pat.toLowerCase()));
        if (hitPattern) {
          hits.push(
            `${relPath}:${exactLine}: hardcoded repo-specific default "${hitPattern}" outside composition-root/config modules (${RULE_ID})`,
          );
        }
      }
    }

    ts.forEachChild(node, visit);
  };

  visit(sf);
};

/** Checks non-test `.ts` modules for direct `process.env` reads and hardcoded repo defaults outside composition roots. */
export const checkCompositionRootDefaults = (
  ts: typeof TsModule,
  rootDir: string,
  tsFiles: readonly string[],
  options?: CompositionRootCheckOptions,
): string[] => {
  const envAllowedGlobs = options?.envAllowedGlobs ?? DEFAULT_ENV_ALLOWED_GLOBS;
  const compositionRootGlobs = options?.compositionRootGlobs ?? DEFAULT_COMPOSITION_ROOT_GLOBS;
  const forbiddenPatterns = options?.forbiddenRepoPatterns ?? DEFAULT_FORBIDDEN_REPO_PATTERNS;
  const allowedFiles = options?.allowedFiles ?? new Set<string>();
  const hits: string[] = [];

  for (const fileEntry of tsFiles) {
    const absPath = path.isAbsolute(fileEntry) ? fileEntry : path.join(rootDir, fileEntry);
    const relPath = path.relative(rootDir, absPath).replace(/\\/g, '/');

    if (!relPath.endsWith('.ts') || relPath.endsWith(DTS_EXTENSION)) continue;
    if (isTestPath(relPath) || isAllowedLintFile(relPath, allowedFiles)) continue;

    const checkEnv = !matchesGlobPatterns(relPath, envAllowedGlobs);
    const checkRepoPatterns = forbiddenPatterns.length > 0 && !matchesGlobPatterns(relPath, compositionRootGlobs);
    if (!checkEnv && !checkRepoPatterns) continue;

    scanCompositionFile(ts, absPath, relPath, checkEnv, checkRepoPatterns, forbiddenPatterns, hits);
  }

  return hits;
};
