import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { DEFAULT_PR_POLICY } from '#config/defaults/changesetDefaults.ts';
import { evaluateChangeset } from '#pr/prGate.ts';
import { resolveTransitiveSurfaceImpact } from '../transitiveSurfaceImpact.ts';

const writePkg = (root: string, relDir: string, name: string, deps: Record<string, string> = {}) => {
  const dir = path.join(root, relDir);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name, dependencies: deps }));
};

describe('resolveTransitiveSurfaceImpact', () => {
  it('propagates core package changes through reverse dependency graph to surface packages', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tsi-'));
    try {
      writePkg(dir, 'packages/core', '@org/core');
      writePkg(dir, 'packages/ui-kit', '@org/ui-kit', { '@org/core': 'workspace:*' });
      writePkg(dir, 'apps/web', '@org/web', { '@org/ui-kit': 'workspace:*' });
      writePkg(dir, 'apps/admin', '@org/admin');

      const report = resolveTransitiveSurfaceImpact({
        rootDir: dir,
        changedPaths: ['packages/core/src/index.ts'],
        policy: {
          ...DEFAULT_PR_POLICY.visualEvidence,
          surfaces: [
            {
              id: 'web',
              label: 'Web App',
              route: '/app',
              globs: ['apps/web/**'],
              packages: ['@org/web'],
              regressionSuites: ['npm run test:web'],
            },
            {
              id: 'admin',
              label: 'Admin',
              route: '/admin',
              globs: ['apps/admin/**'],
              packages: ['@org/admin'],
            },
          ],
        },
      });

      assert.deepEqual(report.directlyChangedPackages, ['@org/core']);
      assert.deepEqual(report.transitivelyImpactedPackages, ['@org/ui-kit', '@org/web']);
      assert.deepEqual(report.affectedSurfaces.map((s) => s.id), ['web']);
      assert.equal(report.visualEvidenceRequired, true);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('wires transitive impact and [x] UI Surface cross-check into evaluateChangeset', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tsi-gate-'));
    try {
      writePkg(dir, 'packages/core', '@org/core');
      writePkg(dir, 'apps/web', '@org/web', { '@org/core': 'workspace:*' });

      const body = [
        'Closes #10',
        '## Overview\nok',
        '## Description\nok',
        '## Testing Instructions\nok',
        '## Operational Readiness Checklist\n- [x] **UI Surface:** verified\n- Rollback: ok\n- Compatibility: ok\n- Monitoring: ok\n- Safety: ok',
      ].join('\n\n');

      const report = evaluateChangeset(
        {
          title: 'feat(core): update helper',
          body,
          rootDir: dir,
          changedFiles: [{ path: 'packages/core/src/helper.ts', additions: 4, deletions: 1 }],
        },
        {
          ...DEFAULT_PR_POLICY,
          visualEvidence: {
            ...DEFAULT_PR_POLICY.visualEvidence,
            mode: 'error',
            surfaces: [{
              id: 'web',
              label: 'Web App',
              globs: ['apps/web/**'],
              packages: ['@org/web'],
            }],
          },
        },
      );

      assert.equal(report.ok, false);
      assert.ok(report.findings.some((f) => f.code === 'MISSING_VISUAL_EVIDENCE'));
      assert.ok(report.findings.some((f) => f.code === 'OPERATIONAL_CHECKLIST_ERROR'));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
