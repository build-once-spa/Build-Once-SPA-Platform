import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';

const TEST_TSCONFIG_RE = /(?:^|\/)tsconfig\.(?:test|spec|vitest|jest)\.json$/i;
const REQUIRED_EXCLUSION_CHECKS: readonly { readonly label: string; readonly matches: (entry: string) => boolean }[] = [
  { label: '**/__tests__/**', matches: (e) => e.includes('__tests__') },
  { label: '**/*.test.*', matches: (e) => e.includes('.test.') },
  { label: '**/*.spec.*', matches: (e) => e.includes('.spec.') },
  { label: '**/*.stories.*', matches: (e) => e.includes('.stories.') },
];

const isPlainRecord = (val: unknown): val is Record<string, unknown> =>
  typeof val === 'object' && val !== null && !Array.isArray(val);

const readTsconfigMeta = (
  ts: typeof TsModule,
  configPath: string,
  seen: Set<string>,
): { readonly noEmit: boolean; readonly exclude?: readonly string[] } => {
  const canonical = path.resolve(configPath);
  if (seen.has(canonical) || !fs.existsSync(canonical)) return { noEmit: false };
  seen.add(canonical);

  const parsed = ts.parseConfigFileTextToJson(canonical, fs.readFileSync(canonical, 'utf8'));
  if (parsed.error || !isPlainRecord(parsed.config)) return { noEmit: false };

  let parentNoEmit = false;
  let parentExclude: readonly string[] | undefined;
  const ext = parsed.config['extends'];
  const extList = typeof ext === 'string' ? [ext] : Array.isArray(ext) ? ext.filter((v): v is string => typeof v === 'string') : [];

  for (const relExt of extList) {
    if (!relExt.startsWith('.')) continue;
    const target = path.resolve(path.dirname(canonical), relExt.endsWith('.json') ? relExt : `${relExt}.json`);
    const parent = readTsconfigMeta(ts, target, seen);
    if (parent.noEmit) parentNoEmit = true;
    if (parent.exclude) parentExclude = parent.exclude;
  }

  const ownOpts = isPlainRecord(parsed.config['compilerOptions']) ? parsed.config['compilerOptions'] : undefined;
  const noEmit = ownOpts && typeof ownOpts['noEmit'] === 'boolean' ? ownOpts['noEmit'] : parentNoEmit;
  const rawExclude = parsed.config['exclude'];
  const ownExclude = Array.isArray(rawExclude) ? rawExclude.filter((v): v is string => typeof v === 'string') : undefined;
  const exclude = ownExclude ?? parentExclude;

  return { noEmit, ...(exclude === undefined ? {} : { exclude }) };
};

const collectTsconfigFiles = (rootDir: string, skipDirs: ReadonlySet<string>): string[] => {
  const found: string[] = [];

  const walk = (dir: string): void => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (!skipDirs.has(entry.name)) walk(path.join(dir, entry.name));
      } else if (entry.isFile() && /^tsconfig(?:\.[^.]+)?\.json$/.test(entry.name)) {
        found.push(path.join(dir, entry.name));
      }
    }
  };

  walk(rootDir);
  return found;
};

/** Audits non-test emitting `tsconfig*.json` files for test/spec/story `exclude` patterns. */
export const checkProdPurityTsconfigs = (
  ts: typeof TsModule,
  rootDir: string,
  skipDirs: ReadonlySet<string>,
): readonly string[] => {
  const hits: string[] = [];
  for (const filePath of collectTsconfigFiles(rootDir, skipDirs)) {
    const rel = path.relative(rootDir, filePath).replace(/\\/g, '/');
    if (TEST_TSCONFIG_RE.test(rel)) continue;
    const meta = readTsconfigMeta(ts, filePath, new Set());
    if (meta.noEmit) continue;

    const excludes = meta.exclude ?? [];
    const missing = REQUIRED_EXCLUSION_CHECKS.filter((req) => !excludes.some(req.matches)).map((req) => req.label);
    if (missing.length > 0) {
      hits.push(`${rel}: emitting tsconfig is missing test/mock exclusions [${missing.join(', ')}] (RFC-001-NO-TEST-OR-MOCK-IN-PROD-BUNDLE)`);
    }
  }
  return hits;
};
