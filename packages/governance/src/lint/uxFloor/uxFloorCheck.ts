import fs from 'node:fs';
import path from 'node:path';
import { RULE_MODE } from '#config/ruleModeEnums.ts';
import { checkUxFloorCss } from './uxFloorCssCheck.ts';
import { checkUxFloorTemplates } from './uxFloorTemplateCheck.ts';
import type { ResolvedLintUxFloorConfig, UxFloorCheckResult } from './types.ts';

const DEFAULT_SKIP_DIRS = new Set([
  'node_modules',
  'dist',
  'dist-lib',
  'dist-legacy',
  'dist-packages',
  'dist-workbench',
  '.git',
  'cdk.out',
  'coverage',
]);
const TEST_FILE_RE = /(?:^|\/)(?:__tests__|__fixtures__|__mocks__)\/|\.(?:test|spec|stories)\.[cm]?[jt]sx?$|\.d\.ts$/;

const collectUxTargetFiles = (rootDir: string, skipDirs: ReadonlySet<string>): { cssFiles: string[]; htmlFiles: string[]; codeFiles: string[] } => {
  const cssFiles: string[] = [];
  const htmlFiles: string[] = [];
  const codeFiles: string[] = [];

  const walk = (dir: string): void => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (!skipDirs.has(entry.name)) walk(path.join(dir, entry.name));
        continue;
      }
      if (!entry.isFile()) continue;
      const fullPath = path.join(dir, entry.name);
      const rel = path.relative(rootDir, fullPath).replace(/\\/g, '/');
      if (TEST_FILE_RE.test(rel)) continue;

      if (entry.name.endsWith('.css')) cssFiles.push(fullPath);
      else if (entry.name.endsWith('.html')) htmlFiles.push(fullPath);
      else if (/\.(?:ts|tsx|mts|js|jsx|mjs)$/.test(entry.name)) codeFiles.push(fullPath);
    }
  };

  walk(rootDir);
  return { cssFiles, htmlFiles, codeFiles };
};

/** Validates `RFC-005-PROD-LAUNCH-UX-FLOOR` static CSS font-size and icon-only button `aria-label` rules. */
export const checkUxFloorStatic = (
  rootDir: string,
  config: ResolvedLintUxFloorConfig,
  skipDirs: ReadonlySet<string> = DEFAULT_SKIP_DIRS,
): UxFloorCheckResult => {
  if (config.mode === RULE_MODE.OFF) {
    return { warnings: [], violations: [], filesChecked: 0 };
  }

  const { cssFiles, htmlFiles, codeFiles } = collectUxTargetFiles(rootDir, skipDirs);
  const hits: string[] = [];

  for (const filePath of cssFiles) {
    const relPath = path.relative(rootDir, filePath).replace(/\\/g, '/');
    hits.push(...checkUxFloorCss(fs.readFileSync(filePath, 'utf8'), relPath, config.minBaseFontSizePx));
  }
  for (const filePath of htmlFiles) {
    const relPath = path.relative(rootDir, filePath).replace(/\\/g, '/');
    const text = fs.readFileSync(filePath, 'utf8');
    hits.push(...checkUxFloorCss(text, relPath, config.minBaseFontSizePx));
    hits.push(...checkUxFloorTemplates(text, relPath));
  }
  for (const filePath of codeFiles) {
    const relPath = path.relative(rootDir, filePath).replace(/\\/g, '/');
    const text = fs.readFileSync(filePath, 'utf8');
    hits.push(...checkUxFloorCss(text, relPath, config.minBaseFontSizePx));
    hits.push(...checkUxFloorTemplates(text, relPath));
  }

  const filesChecked = cssFiles.length + htmlFiles.length + codeFiles.length;
  return config.mode === RULE_MODE.WARN
    ? { warnings: hits, violations: [], filesChecked }
    : { warnings: [], violations: hits, filesChecked };
};
