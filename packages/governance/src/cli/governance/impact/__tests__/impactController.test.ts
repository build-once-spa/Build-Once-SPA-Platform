import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { DEFAULT_GOVERNANCE_CONFIG } from '#config/defaults/governanceDefaults.ts';
import { createGovernanceServices } from '#cli/core/router.ts';
import { handleImpact } from '../impactController.ts';

describe('impactController', () => {
  const buildServices = (regressionSuites: readonly string[]) =>
    createGovernanceServices({
      loadGovernanceConfig: async () => ({
        sourcePath: null,
        sourceKind: 'default',
        config: {
          ...DEFAULT_GOVERNANCE_CONFIG,
          changesetPolicy: {
            ...DEFAULT_GOVERNANCE_CONFIG.changesetPolicy,
            visualEvidence: {
              ...DEFAULT_GOVERNANCE_CONFIG.changesetPolicy.visualEvidence,
              surfaces: [
                {
                  id: 'portal',
                  label: 'Portal',
                  route: '/portal',
                  globs: ['apps/portal/**'],
                  packages: ['@org/portal'],
                  regressionSuites,
                },
              ],
            },
          },
        },
      }),
    });

  it('reports transitive packages, affected surfaces, and executes regression suites', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'impact-ctrl-'));
    try {
      fs.mkdirSync(path.join(dir, 'packages/core'), { recursive: true });
      fs.mkdirSync(path.join(dir, 'apps/portal'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'packages/core/package.json'), JSON.stringify({ name: '@org/core' }));
      fs.writeFileSync(
        path.join(dir, 'apps/portal/package.json'),
        JSON.stringify({ name: '@org/portal', dependencies: { '@org/core': 'workspace:*' } }),
      );

      const okRes = await handleImpact({
        command: 'impact',
        flags: { root: dir, files: 'packages/core/src/index.ts', 'run-regressions': true },
        cwd: dir,
        services: buildServices(['node -e "process.exit(0)"']),
      });

      assert.equal(okRes.ok, true);
      const data = okRes.body.data as {
        directlyChangedPackages: string[];
        transitivelyImpactedPackages: string[];
        affectedSurfaces: Array<{ id: string; route?: string; regressionSuites: string[] }>;
        visualEvidenceRequired: boolean;
      };
      assert.deepEqual(data.directlyChangedPackages, ['@org/core']);
      assert.deepEqual(data.transitivelyImpactedPackages, ['@org/portal']);
      assert.equal(data.affectedSurfaces[0]?.route, '/portal');
      assert.equal(data.visualEvidenceRequired, true);

      const failRes = await handleImpact({
        command: 'impact',
        flags: { root: dir, files: 'packages/core/src/index.ts', 'run-regressions': true },
        cwd: dir,
        services: buildServices(['node -e "process.exit(1)"']),
      });
      assert.equal(failRes.ok, false);
      assert.equal(failRes.statusCode, 422);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
