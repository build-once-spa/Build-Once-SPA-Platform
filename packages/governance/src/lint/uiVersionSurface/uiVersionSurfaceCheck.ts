import { PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';
import { UI_VERSION_SURFACE_MARKER, UI_VERSION_SURFACE_MODE } from './enums.ts';
import type {
  UiVersionSurfaceMarker,
  UiVersionSurfaceOptions,
  UiVersionSurfaceResult,
} from './types.ts';

/** Closed-world status outcomes for `checkUiVersionSurface`. */
export const UI_VERSION_SURFACE_STATUS = /*#__PURE__*/ Object.freeze({
  PASSED: 'passed',
  SKIPPED: 'skipped',
  MISSING_SURFACE: 'missing-surface',
} as const);

/** Status type returned by `checkUiVersionSurface`. */
export type UiVersionSurfaceStatus = (typeof UI_VERSION_SURFACE_STATUS)[keyof typeof UI_VERSION_SURFACE_STATUS];
const STATUS_VALUES: ReadonlySet<string> = new Set(Object.values(UI_VERSION_SURFACE_STATUS));

/** Runtime type guard for `UiVersionSurfaceStatus`. */
export const isUiVersionSurfaceStatus = (value: unknown): value is UiVersionSurfaceStatus =>
  typeof value === 'string' && STATUS_VALUES.has(value);

const DEFAULT_SKIP_DIRS: ReadonlySet<string> = new Set([
  'node_modules', '.git', 'dist', 'dist-lib', 'dist-legacy', 'dist-packages', 'dist-workbench', 'coverage', 'cdk.out',
]);
const TEST_FILE_RE = /(?:^|\/)__tests__\/|\.(?:test|spec)\.[cm]?[jt]sx?$/;
const SOURCE_EXT_RE = /\.(?:ts|tsx|js|jsx|mjs|mts|vue|svelte|html)$/;
const VERSION_REF_EXT_RE = /\.(?:ts|tsx|js|jsx|mjs|mts|vue|svelte|html|json)$/;
const ALL_MARKERS: readonly UiVersionSurfaceMarker[] = Object.values(UI_VERSION_SURFACE_MARKER);

const collectFiles = (dir: string, extRe: RegExp, skipDirs: ReadonlySet<string>, excludeTests: boolean, rootDir: string): string[] => {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];

  const walk = (current: string): void => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (!skipDirs.has(entry.name)) walk(path.join(current, entry.name));
        continue;
      }

      if (!entry.isFile() || !extRe.test(entry.name)) continue;
      const full = path.join(current, entry.name);
      const rel = path.relative(rootDir, full).replace(/\\/g, '/');
      if (excludeTests && TEST_FILE_RE.test(rel)) continue;
      results.push(full);
    }
  };

  walk(dir);
  return results;
};

const repoReferencesVersionJson = (rootDir: string, skipDirs: ReadonlySet<string>): boolean => {
  const candidates = [
    path.join(rootDir, PACKAGE_MANIFEST_FILENAME),
    path.join(rootDir, 'index.html'),
    ...collectFiles(path.join(rootDir, 'src'), VERSION_REF_EXT_RE, skipDirs, true, rootDir),
    ...collectFiles(path.join(rootDir, 'apps'), VERSION_REF_EXT_RE, skipDirs, true, rootDir),
    ...collectFiles(path.join(rootDir, 'public'), VERSION_REF_EXT_RE, skipDirs, true, rootDir),
  ];

  for (const filePath of candidates) {
    if (fs.existsSync(filePath) && fs.readFileSync(filePath, 'utf8').includes('version.json')) return true;
  }

  return false;
};

/** Verifies web UI repos emitting/referencing `version.json` mount a user-visible version surface in `src/` or `apps/`. */
export const checkUiVersionSurface = (rootDir: string, options?: UiVersionSurfaceOptions): UiVersionSurfaceResult => {
  const mode = options?.mode ?? UI_VERSION_SURFACE_MODE.ERROR;
  if (mode === UI_VERSION_SURFACE_MODE.OFF) {
    return {
      ok: true,
      status: UI_VERSION_SURFACE_STATUS.SKIPPED,
      referencesVersionJson: false,
      filesScanned: 0,
      matchedMarkers: [],
      violations: [],
      warnings: [],
    };
  }

  const skipDirs = options?.skipDirs ?? DEFAULT_SKIP_DIRS;
  const uiFiles = [
    ...collectFiles(path.join(rootDir, 'src'), SOURCE_EXT_RE, skipDirs, true, rootDir),
    ...collectFiles(path.join(rootDir, 'apps'), SOURCE_EXT_RE, skipDirs, true, rootDir),
  ];
  const referencesVersionJson = repoReferencesVersionJson(rootDir, skipDirs);

  if (!referencesVersionJson || uiFiles.length === 0) {
    return {
      ok: true,
      status: UI_VERSION_SURFACE_STATUS.SKIPPED,
      referencesVersionJson,
      filesScanned: uiFiles.length,
      matchedMarkers: [],
      violations: [],
      warnings: [],
    };
  }

  const found = new Set<UiVersionSurfaceMarker>();
  for (const filePath of uiFiles) {
    const content = fs.readFileSync(filePath, 'utf8');
    for (const marker of ALL_MARKERS) {
      if (content.includes(marker)) found.add(marker);
    }
  }

  if (found.size > 0) {
    return {
      ok: true,
      status: UI_VERSION_SURFACE_STATUS.PASSED,
      referencesVersionJson: true,
      filesScanned: uiFiles.length,
      matchedMarkers: [...found],
      violations: [],
      warnings: [],
    };
  }

  const msg = `${rootDir}: repo emits or references version.json but no user-visible version surface (${ALL_MARKERS.join(', ')}) was found in src/ or apps/`;
  return mode === UI_VERSION_SURFACE_MODE.WARN
    ? {
      ok: true,
      status: UI_VERSION_SURFACE_STATUS.MISSING_SURFACE,
      referencesVersionJson: true,
      filesScanned: uiFiles.length,
      matchedMarkers: [],
      violations: [],
      warnings: [msg],
    }
    : {
      ok: false,
      status: UI_VERSION_SURFACE_STATUS.MISSING_SURFACE,
      referencesVersionJson: true,
      filesScanned: uiFiles.length,
      matchedMarkers: [],
      violations: [msg],
      warnings: [],
    };
};
