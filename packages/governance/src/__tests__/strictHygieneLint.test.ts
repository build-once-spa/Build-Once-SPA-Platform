import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import {
  DEFAULT_GOVERNANCE_CONFIG,
  DEFAULT_LINT_CONFIG,
  DEFAULT_STRICT_HYGIENE_CONFIG,
  dispatchGovernanceCli,
  mergeGovernanceConfig,
  runRfcLint,
} from '../index.ts';
import type { RfcLintReport } from '../index.ts';

async function withTempWorkspace(run: (tmpDir: string) => Promise<void>): Promise<void> {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'bosp-strict-lint-'));
  try {
    await run(tmpDir);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
}

describe('RFC-001 AST bypass closure (default MUST rules)', () => {
  it('flags non-chained store.getState() outside selectors/ while allowing inside selectors/ and store/', async () => {
    await withTempWorkspace(async (tmpDir) => {
      await fs.mkdir(path.join(tmpDir, 'src', 'views'), { recursive: true });
      await fs.mkdir(path.join(tmpDir, 'src', 'selectors'), { recursive: true });
      await fs.mkdir(path.join(tmpDir, 'src', 'store'), { recursive: true });

      await fs.writeFile(
        path.join(tmpDir, 'src', 'views', 'panel.ts'),
        'export function readCount(ecoStore: { getState: () => { n: number } }): number {\n  const s = ecoStore.getState();\n  return s.n;\n}\n',
      );
      await fs.writeFile(
        path.join(tmpDir, 'src', 'selectors', 'eco.ts'),
        'export function selectCount(ecoStore: { getState: () => { n: number } }): number {\n  const s = ecoStore.getState();\n  return s.n;\n}\n',
      );
      await fs.writeFile(
        path.join(tmpDir, 'src', 'store', 'eco.ts'),
        'export function readInternal(ecoStore: { getState: () => { n: number } }): number {\n  const s = ecoStore.getState();\n  return s.n;\n}\n',
      );

      const report = await runRfcLint({ rootDir: tmpDir });
      assert.equal(report.ok, false);
      assert.equal(report.violations.length, 1);
      assert.match(report.violations[0] ?? '', /src\/views\/panel\.ts:2: direct store\.getState\(\)/);
    });
  });

  it('flags navigator.platform, maxTouchPoints, and TV vendor globals outside platform/ while allowing inside platform/', async () => {
    await withTempWorkspace(async (tmpDir) => {
      await fs.mkdir(path.join(tmpDir, 'src', 'views'), { recursive: true });
      await fs.mkdir(path.join(tmpDir, 'src', 'platform'), { recursive: true });

      await fs.writeFile(
        path.join(tmpDir, 'src', 'views', 'probe.ts'),
        [
          'declare const window: { tizen?: unknown; webOS?: unknown; VIZIO?: unknown; Hisense?: unknown };',
          'export function inspectEnv(): boolean {',
          '  return Boolean(navigator.platform && navigator.maxTouchPoints && window.tizen && window.webOS);',
          '}',
          '',
        ].join('\n'),
      );
      await fs.writeFile(
        path.join(tmpDir, 'src', 'platform', 'device.ts'),
        [
          'declare const window: { tizen?: unknown; webOS?: unknown };',
          'export function detectPlatform(): boolean {',
          '  return Boolean(navigator.platform && navigator.maxTouchPoints && window.tizen && window.webOS);',
          '}',
          '',
        ].join('\n'),
      );

      const report = await runRfcLint({ rootDir: tmpDir });
      assert.equal(report.ok, false);
      assert.ok(report.violations.some((v) => v.includes('src/views/probe.ts') && v.includes('navigator.platform')));
      assert.ok(report.violations.some((v) => v.includes('src/views/probe.ts') && v.includes('navigator.maxTouchPoints')));
      assert.ok(report.violations.some((v) => v.includes('src/views/probe.ts') && v.includes('window.tizen')));
      assert.ok(report.violations.some((v) => v.includes('src/views/probe.ts') && v.includes('window.webOS')));
      assert.equal(report.violations.some((v) => v.includes('src/platform/device.ts')), false);
    });
  });
});

describe('configurable lint.strictHygiene modes and rules', () => {
  it('merges strictHygiene defaults and overrides cleanly via mergeGovernanceConfig', () => {
    assert.equal(DEFAULT_LINT_CONFIG.strictHygiene.mode, 'off');
    const merged = mergeGovernanceConfig(DEFAULT_GOVERNANCE_CONFIG, {
      lint: { strictHygiene: { mode: 'audit', noRawHexColors: false } },
    });
    assert.equal(merged.lint.strictHygiene.mode, 'audit');
    assert.equal(merged.lint.strictHygiene.noRawHexColors, false);
    assert.equal(merged.lint.strictHygiene.noNonNullAssertion, true);
  });

  it('emits 0 strict hits when off, warnings when audit, and failing violations when enforce', async () => {
    await withTempWorkspace(async (tmpDir) => {
      await fs.mkdir(path.join(tmpDir, 'src', 'views'), { recursive: true });
      await fs.mkdir(path.join(tmpDir, 'src', 'styles'), { recursive: true });
      await fs.mkdir(path.join(tmpDir, 'src', 'platform'), { recursive: true });

      await fs.writeFile(
        path.join(tmpDir, 'src', 'views', 'Card.ts'),
        [
          'export function renderCard(items: string[], raw: unknown): string {',
          '  const first = items[0]!;',
          '  const label = raw as string;',
          '  const compact = window.matchMedia("(max-width: 600px)").matches;',
          '  try {',
          '    return `<div style="margin:0" data-x="${compact}"><svg><rect fill="#94a3b8" /></svg>${first}${label}</div>`;',
          '  } catch {',
          '    /* private mode */',
          '  }',
          '  return "";',
          '}',
          '',
        ].join('\n'),
      );
      await fs.writeFile(
        path.join(tmpDir, 'src', 'styles', 'themeStyles.ts'),
        'export const THEME_CSS = "--accent: #38bdf8; --surface: #0b0d14;";\n',
      );
      await fs.writeFile(
        path.join(tmpDir, 'src', 'platform', 'mediaQuery.ts'),
        'export function isReduced(): boolean { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; }\n',
      );

      const offReport = await runRfcLint({ rootDir: tmpDir });
      assert.equal(offReport.ok, true);
      assert.equal(offReport.violations.length, 0);
      assert.equal(offReport.warnings, undefined);

      const auditReport = await runRfcLint({
        rootDir: tmpDir,
        strictHygiene: { ...DEFAULT_STRICT_HYGIENE_CONFIG, mode: 'audit' },
      });
      assert.equal(auditReport.ok, true);
      assert.equal(auditReport.violations.length, 0);
      assert.ok((auditReport.warnings?.length ?? 0) >= 6);

      const enforceReport = await runRfcLint({
        rootDir: tmpDir,
        strictHygiene: { ...DEFAULT_STRICT_HYGIENE_CONFIG, mode: 'enforce' },
      });
      assert.equal(enforceReport.ok, false);
      assert.ok(enforceReport.violations.some((v) => v.includes('RFC-001-NO-NON-NULL')));
      assert.ok(enforceReport.violations.some((v) => v.includes('RFC-001-NO-UNSAFE-CAST')));
      assert.ok(enforceReport.violations.some((v) => v.includes('RFC-001-NO-EMPTY-CATCH')));
      assert.ok(enforceReport.violations.some((v) => v.includes('matchMedia')));
      assert.ok(enforceReport.violations.some((v) => v.includes('RFC-005-NO-INLINE-STYLES')));
      assert.ok(enforceReport.violations.some((v) => v.includes('RFC-005-THEME-TOKENS')));
      assert.equal(enforceReport.violations.some((v) => v.includes('themeStyles.ts')), false);
      assert.equal(enforceReport.violations.some((v) => v.includes('mediaQuery.ts')), false);

      const cliRes = await dispatchGovernanceCli(['lint', '--root', tmpDir, '--strict-hygiene']);
      assert.equal(cliRes.ok, false);
      assert.equal((cliRes.body.data as RfcLintReport).violations.length, enforceReport.violations.length);
    });
  });

  it('allows as const, as unknown, allowedCastFiles, and rfc-allow comments cleanly', async () => {
    await withTempWorkspace(async (tmpDir) => {
      await fs.mkdir(path.join(tmpDir, 'src', 'views'), { recursive: true });
      await fs.writeFile(
        path.join(tmpDir, 'src', 'views', 'safe.ts'),
        [
          'export const MODES = ["dark", "light"] as const;',
          'export function parseValue(input: string, items: string[]): string {',
          '  const widened = input as unknown;',
          '  // rfc-allow RFC-001-NO-NON-NULL: guarded non-empty length above',
          '  const head = items[0]!;',
          '  // rfc-allow RFC-001-NO-UNSAFE-CAST: verified by runtime parser',
          '  const typed = widened as string;',
          '  try {',
          '    return `${head}${typed}`;',
          '  } catch {',
          '    // rfc-allow RFC-001-NO-EMPTY-CATCH: private mode storage unavailable',
          '  }',
          '  return "";',
          '}',
          '',
        ].join('\n'),
      );
      await fs.writeFile(
        path.join(tmpDir, 'src', 'views', 'boundary.ts'),
        'export function parseJson(raw: unknown): Record<string, unknown> { return raw as Record<string, unknown>; }\n',
      );

      const report = await runRfcLint({
        rootDir: tmpDir,
        allowedCastFiles: ['boundary.ts'],
        strictHygiene: { ...DEFAULT_STRICT_HYGIENE_CONFIG, mode: 'enforce' },
      });
      assert.equal(report.ok, true);
      assert.deepEqual(report.violations, []);
    });
  });
});
