import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import type * as TsModule from 'typescript';
import { collectDeprecatedExports, collectLocalImports } from './deprecationAstHelpers.ts';
import { DEPRECATION_CHECK_MODE, DEPRECATION_VIOLATION_CODE } from './enums.ts';
import type { DeprecationDisciplineOptions, DeprecationDisciplineResult, DeprecationViolation } from './types.ts';

const DEFAULT_SKIP_DIRS: ReadonlySet<string> = new Set([
  'node_modules', '.git', 'dist', 'dist-lib', 'dist-legacy', 'dist-packages', 'dist-workbench', 'coverage', 'cdk.out',
]);
const TEST_FILE_RE = /(?:^|\/)(?:__tests__|tests)\/|\.(?:test|spec)\.[cm]?[jt]sx?$|\.d\.ts$/;
const SOURCE_EXT_RE = /\.tsx?$/;
const REPLACEMENT_RE = /\b(?:Use|Replace with|Prefer)\s+\S+/i;
const SUNSET_BOUND_RE = /\b(?:sunset:\s*(?<bound>\d{4}-\d{2}-\d{2}|v?\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)|tracking:\s*#\d+)/i;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const collectSourceFiles = (rootDir: string, skipDirs: ReadonlySet<string>): string[] => {
  if (!fs.existsSync(rootDir)) return [];
  const results: string[] = [];

  const walk = (current: string): void => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (!skipDirs.has(entry.name)) walk(path.join(current, entry.name));
        continue;
      }

      if (!entry.isFile() || !SOURCE_EXT_RE.test(entry.name)) continue;
      const fullPath = path.resolve(current, entry.name);
      if (!TEST_FILE_RE.test(path.relative(rootDir, fullPath).replace(/\\/g, '/'))) results.push(fullPath);
    }
  };

  walk(rootDir);
  return results.sort();
};

const validateDeprecatedTag = (
  relFile: string,
  line: number,
  symbol: string,
  tagText: string,
  today: string,
): DeprecationViolation[] => {
  const hits: DeprecationViolation[] = [];

  if (!REPLACEMENT_RE.test(tagText)) {
    hits.push({
      file: relFile, line, symbol, code: DEPRECATION_VIOLATION_CODE.MISSING_REPLACEMENT,
      message: `${relFile}:${line}: @deprecated export '${symbol}' must include a replacement pointer (Use ... / Replace with ... / Prefer ...)`,
    });
  }

  const sunsetMatch = SUNSET_BOUND_RE.exec(tagText);
  if (!sunsetMatch) {
    hits.push({
      file: relFile, line, symbol, code: DEPRECATION_VIOLATION_CODE.MISSING_SUNSET,
      message: `${relFile}:${line}: @deprecated export '${symbol}' must include a sunset/tracking bound (sunset: <semver|YYYY-MM-DD> or tracking: #<num>)`,
    });
    return hits;
  }

  const bound = sunsetMatch.groups?.['bound'];
  if (bound && ISO_DATE_RE.test(bound) && bound < today) {
    hits.push({
      file: relFile, line, symbol, code: DEPRECATION_VIOLATION_CODE.EXPIRED_SUNSET,
      message: `${relFile}:${line}: @deprecated export '${symbol}' has expired sunset date ${bound} (today: ${today})`,
    });
  }
  return hits;
};

/** Enforces `@deprecated` replacement pointers, sunset/tracking bounds, and zero self-consumption in `rootDir`. */
export const checkDeprecationDiscipline = (
  rootDir: string,
  options?: DeprecationDisciplineOptions,
): DeprecationDisciplineResult => {
  const mode = options?.mode ?? DEPRECATION_CHECK_MODE.ERROR;
  if (mode === DEPRECATION_CHECK_MODE.OFF) {
    return {
      ok: true,
      filesScanned: 0,
      deprecatedExportsFound: 0,
      violations: [],
      warnings: [],
    };
  }

  const req = createRequire(import.meta.url);
  const ts: typeof TsModule = options?.ts ?? req('typescript');
  const today = options?.today ?? new Date().toISOString().slice(0, 10);
  const resolvedRoot = path.resolve(rootDir);
  const files = collectSourceFiles(resolvedRoot, options?.skipDirs ?? DEFAULT_SKIP_DIRS);

  const deprecatedByFile = new Map<string, Set<string>>();
  const parsedFiles: Array<{ readonly filePath: string; readonly relFile: string; readonly sf: TsModule.SourceFile }> = [];
  const findings: DeprecationViolation[] = [];
  let deprecatedExportsFound = 0;

  for (const filePath of files) {
    const relFile = path.relative(resolvedRoot, filePath).replace(/\\/g, '/');
    const sf = ts.createSourceFile(filePath, fs.readFileSync(filePath, 'utf8'), ts.ScriptTarget.Latest, true);
    parsedFiles.push({ filePath, relFile, sf });
    const deprecatedExports = collectDeprecatedExports(ts, sf);
    if (deprecatedExports.length === 0) continue;

    const symbols = new Set<string>();
    for (const entry of deprecatedExports) {
      deprecatedExportsFound += 1;
      symbols.add(entry.symbol);
      findings.push(...validateDeprecatedTag(relFile, entry.line, entry.symbol, entry.tagText, today));
    }
    deprecatedByFile.set(filePath, symbols);
  }

  for (const { filePath, relFile, sf } of parsedFiles) {
    for (const imp of collectLocalImports(ts, sf, filePath)) {
      if (!deprecatedByFile.get(imp.targetFile)?.has(imp.symbol)) continue;
      findings.push({
        file: relFile, line: imp.line, symbol: imp.symbol, code: DEPRECATION_VIOLATION_CODE.SELF_DEPRECATED_IMPORT,
        message: `${relFile}:${imp.line}: internal file imports locally-defined @deprecated export '${imp.symbol}'`,
      });
    }
  }

  return mode === DEPRECATION_CHECK_MODE.WARN
    ? {
      ok: true,
      filesScanned: files.length,
      deprecatedExportsFound,
      violations: [],
      warnings: findings,
    }
    : {
      ok: findings.length === 0,
      filesScanned: files.length,
      deprecatedExportsFound,
      violations: findings,
      warnings: [],
    };
};
