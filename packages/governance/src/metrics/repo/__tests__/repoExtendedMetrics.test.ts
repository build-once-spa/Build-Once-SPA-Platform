import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { captureRepoMetrics } from '../repoMetricsCapture.ts';
import { parseMetricsCliArgs } from '../repoMetricsCli.ts';
import { diffRepoMetrics } from '../repoMetricsDiff.ts';
import { formatCaptureReportMarkdown } from '../repoMetricsFormatter.ts';

describe('repoExtendedMetrics', () => {
  it('collects extended dimensions when extended=true while keeping default capture clean', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-rm-ext-'));
    try {
      const repo = path.join(tmp, 'sample-repo');
      fs.mkdirSync(path.join(repo, 'src', '__tests__'), { recursive: true });
      fs.mkdirSync(path.join(repo, 'dist-lib'), { recursive: true });
      fs.mkdirSync(path.join(repo, 'coverage'), { recursive: true });
      fs.mkdirSync(path.join(repo, '.ai'), { recursive: true });

      fs.writeFileSync(
        path.join(repo, 'package.json'),
        JSON.stringify({
          name: 'sample-ext-repo',
          type: 'module',
          scripts: {
            typecheck: 'tsc --noEmit',
            build: 'tsc',
            test: 'node --test',
            'bench:tv:run': 'node tv.js',
          },
        }),
      );
      fs.writeFileSync(path.join(repo, 'AGENTS.md'), 'A'.repeat(400));
      fs.writeFileSync(path.join(repo, 'src', 'types.ts'), 'export interface WidgetLike { readonly id: string; }\n');
      fs.writeFileSync(path.join(repo, 'src', '__tests__', 'types.test.ts'), 'export interface TestOnlyLike { ok: boolean; }\n');
      fs.writeFileSync(path.join(repo, 'dist-lib', 'index.js'), 'export const x = 1;\n');
      fs.writeFileSync(
        path.join(repo, 'coverage', 'coverage-summary.json'),
        JSON.stringify({
          total: {
            lines: { pct: 91.5 },
            branches: { pct: 82.0 },
            functions: { pct: 88.0 },
          }
        }),
      );

      const parsed = parseMetricsCliArgs(['capture', '--repo', repo, '--extended']);
      assert.equal(parsed.extended, true);

      const baseline = await captureRepoMetrics({
        roots: [repo],
        now: () => new Date('2026-01-01T00:00:00.000Z'),
      });
      assert.equal(baseline.repos[0]?.extended, undefined);

      const extendedReport = await captureRepoMetrics({
        roots: [repo],
        extended: true,
        commands: ['echo ok'],
        commandRunner: (command) => ({
          command,
          ok: true,
          exitCode: 0,
          durationMs: 42,
        }),
        lintRunner: async () => ({
          ok: false,
          violations: ['src/a.ts:1: double cast `as unknown as` outside quarantined boundary'],
          warnings: ['src/b.ts:2: Reflect.get() any-escape is forbidden (RFC-001-NO-REFLECT-ANY-ESCAPE)'],
        }),
        now: () => new Date('2026-01-01T00:00:00.000Z'),
      });

      const ext = extendedReport.repos[0]?.extended;
      assert.ok(ext);
      assert.equal(ext.dxLatency.availableScripts.typecheck, 'typecheck');
      assert.equal(ext.dxLatency.availableScripts.build, 'build');
      assert.equal(ext.dxLatency.availableScripts.test, 'test');
      assert.equal(ext.dxLatency.timedCommandCount, 1);
      assert.equal(ext.dxLatency.totalDurationMs, 42);
      assert.equal(ext.lint.lintOk, false);
      assert.equal(ext.lint.violationCount, 1);
      assert.equal(ext.lint.warningCount, 1);
      assert.equal(ext.lint.violationsByRule['RFC-001-NO-DOUBLE-CAST'], 1);
      assert.equal(ext.lint.warningsByRule['RFC-001-NO-REFLECT-ANY-ESCAPE'], 1);
      assert.equal(ext.lint.likeInterfaceCount, 1);
      assert.equal(ext.runtimeBudgets.hasBenchTvScript, true);
      assert.equal(ext.runtimeBudgets.distLibUnderSmartTvCap, true);
      assert.equal(ext.testHealth.testFileCount, 1);
      assert.equal(ext.testHealth.coverageLinesPct, 91.5);
      assert.equal(ext.aiContext.hasAiDir, true);
      assert.equal(ext.aiContext.agentsMdBytes, 400);
      assert.equal(ext.aiContext.agentsEstTokens, 100);

      const diff = diffRepoMetrics(baseline, extendedReport);
      const entry = diff.entries[0];
      assert.equal(entry?.metrics['extended.lint.likeInterfaceCount']?.delta, 1);

      const md = formatCaptureReportMarkdown(extendedReport);
      assert.equal(md.includes('Extended Lint'), true);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
