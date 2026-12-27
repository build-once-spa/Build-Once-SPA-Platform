import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { auditCoverageScope } from '../coverageScopeAudit.ts';

function writeTempRepo(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-cov-scope-'));
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(dir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content, 'utf8');
  }

  return dir;
}

describe('auditCoverageScope', () => {
  it('flags active behavioral directories omitted from coverage.includes or dropped by excludes', () => {
    const tmpDir = writeTempRepo({
      'src/index.ts': "export * from './core/index.ts';\n",
      'src/types/models.ts': 'export interface Model { id: string }\n',
      'src/core/index.ts': "export { engine } from './engine.ts';\n",
      'src/core/engine.ts': 'export function engine(): number { return 1; }\n',
      'src/core/__tests__/engine.test.ts': 'export {};\n',
      'src/omitted/worker.ts': 'export function work(): void {}\n',
      'src/dropped/helper.ts': 'export const help = (): number => 2;\n',
      'src/cli/main.ts': 'export function runCli(): void {}\n',
    });

    try {
      const res = auditCoverageScope({
        rootDir: tmpDir,
        sourceRoots: ['src'],
        includes: ['src/core/**/*.ts', 'src/dropped/**/*.ts'],
        excludes: ['src/dropped/**'],
        documentedExclusions: ['src/cli'],
      });

      assert.equal(res.ok, false);
      assert.deepEqual(res.coveredDirs, ['src/core']);
      assert.deepEqual(res.excludedDirs, ['src/cli']);
      assert.deepEqual(res.omittedDirs, ['src/dropped', 'src/omitted']);
      assert.deepEqual(res.violations, [
        'src/dropped: directory omitted from coverage.includes (RFC-001-COVERAGE-SCOPE-COMPLETENESS)',
        'src/omitted: directory omitted from coverage.includes (RFC-001-COVERAGE-SCOPE-COMPLETENESS)',
      ]);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('passes when all active behavioral directories are covered or documented as exclusions', () => {
    const tmpDir = writeTempRepo({
      'packages/gov/src/lint/check.ts': 'export function check(): boolean { return true; }\n',
      'packages/gov/src/cli/entry.ts': 'export function cli(): void {}\n',
      'packages/gov/src/types/contracts.ts': 'export interface Rule { id: string }\n',
    });

    try {
      const res = auditCoverageScope({
        rootDir: tmpDir,
        sourceRoots: ['packages'],
        includes: ['packages/*/src/**/*.ts'],
        excludes: ['**/__tests__/**', '**/cli/**'],
        documentedExclusions: ['cli'],
      });

      assert.equal(res.ok, true);
      assert.deepEqual(res.coveredDirs, ['packages/gov/src/lint']);
      assert.deepEqual(res.excludedDirs, ['packages/gov/src/cli']);
      assert.deepEqual(res.omittedDirs, []);
      assert.deepEqual(res.violations, []);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
