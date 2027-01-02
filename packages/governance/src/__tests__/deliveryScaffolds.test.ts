import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  DEFAULT_GOVERNANCE_CONFIG,
  mergeGovernanceConfig,
  planRepoScaffolds,
  syncRepoScaffolds,
  checkRepoScaffolds,
} from '../index.ts';
import { renderRfcComplianceWorkflow } from '../scaffolds/rfcAndPublishWorkflows.ts';

describe('delivery, rfc-compliance, and npm-publish repo scaffolds', () => {
  it('plans and syncs buildOnceDelivery DAG, rfcCompliance, npmPublish, and parallel mergeGate cleanly', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-delivery-scaffolds-'));
    try {
      const cfg = mergeGovernanceConfig(DEFAULT_GOVERNANCE_CONFIG, {
        repoScaffolds: {
          workflows: {
            mergeGate: {
              parallelCheckScripts: 'typecheck lint quality:check',
              parallelTestScripts: 'test:coverage:gate test:e2e',
              uploadArtifactName: 'dist-${{ github.sha }}',
              uploadArtifactPath: 'dist',
              uploadArtifactRetentionDays: 2,
            },
            rfcCompliance: {
              configPath: 'build-once-spa.config.ts',
              rfcRef: 'v2.46',
              allFiles: true,
              govCli: 'npx --yes @build-once-spa/governance@0.18.0',
            },
            npmPublish: {
              scope: '@openwebclient',
              includeRoot: true,
              buildCommand: 'npm run build:legacy:run',
              parallelVerifyScripts: 'typecheck lint quality:check test:unit',
              trackDeliveryTickets: true,
            },
            buildOnceDelivery: {
              artifactNamePrefix: 'spa-dist',
              configPath: 'build-once-spa.config.ts',
              typecheckCommand: 'npm run check:parallel',
              lintCommand: '',
              firebase: {
                gcpProjectId: 'openweb-static-hosting',
                firebaseSiteId: 'bbcawodu-portfolio',
                verifyExpectSelector: 'main',
              },
              pages: {
                basePath: '/portfolio',
                postDeployJobName: 'sync-root-domain',
                postDeployCommand: 'node scripts/dispatch-root-deploy.ts',
                postDeployVerifyCommand: 'node scripts/verify-live-origin.ts',
              },
            },
          },
        },
      });

      const planned = planRepoScaffolds(cfg);
      assert.deepEqual(
        planned.map((p) => p.kind),
        ['merge-gate', 'pr-policy', 'rfc-compliance', 'npm-publish', 'build-once-delivery'],
      );

      const mergeGate = planned.find((p) => p.kind === 'merge-gate')?.content ?? '';
      assert.ok(mergeGate.includes("parallel-check-scripts: 'typecheck lint quality:check'"));
      assert.ok(mergeGate.includes("upload-artifact-name: 'dist-${{ github.sha }}'"));
      assert.ok(mergeGate.includes('run-pr-gate: false'));
      assert.ok(mergeGate.includes('types: [opened, synchronize, reopened, ready_for_review]'));

      const prPolicy = planned.find((p) => p.kind === 'pr-policy')?.content ?? '';
      assert.match(prPolicy, /^name: PR Policy$/m);
      assert.ok(prPolicy.includes('types: [opened, synchronize, reopened, ready_for_review, edited, labeled, unlabeled]'));
      assert.ok(prPolicy.includes('pr-policy-gate:'));
      assert.ok(prPolicy.includes('run-pr-gate: true'));
      assert.ok(prPolicy.includes('run-quality-check: false'));

      const rfc = planned.find((p) => p.kind === 'rfc-compliance')?.content ?? '';
      assert.ok(rfc.includes('reusable-rfc-compliance.yml@main'));
      assert.ok(rfc.includes('all-files: true'));

      const npmPub = planned.find((p) => p.kind === 'npm-publish')?.content ?? '';
      assert.ok(npmPub.includes('reusable-npm-publish.yml@main'));
      assert.ok(npmPub.includes("parallel-verify-scripts: 'typecheck lint quality:check test:unit'"));
      assert.ok(npmPub.includes('include-root: true'));

      const delivery = planned.find((p) => p.kind === 'build-once-delivery')?.content ?? '';
      assert.match(delivery, /^name: CI & Deploy$/m);
      assert.ok(delivery.includes("upload-artifact-name: spa-dist-${{ github.sha }}"));
      assert.ok(delivery.includes('artifact-name: spa-dist-${{ github.sha }}'));
      assert.ok(delivery.includes('needs: build-and-verify'));
      assert.equal(delivery.includes('pr-policy-gate:'), false);
      assert.ok(delivery.includes('sync-root-domain:'));
      assert.ok(delivery.includes('types: [opened, synchronize, reopened, ready_for_review, closed]'));
      assert.equal(delivery.includes('meta-pr-'), false);

      const syncRes = syncRepoScaffolds(dir, cfg);
      assert.equal(syncRes.written.length, 5);
      assert.equal(checkRepoScaffolds(dir, cfg).ok, true);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('declares every input emitted by renderRfcComplianceWorkflow inside reusable-rfc-compliance.yml', () => {
    const workflowPath = path.resolve(
      import.meta.dirname,
      '../../../../.github/workflows/reusable-rfc-compliance.yml',
    );
    const reusableYml = fs.readFileSync(workflowPath, 'utf8');
    const rendered = renderRfcComplianceWorkflow({
      configPath: 'build-once-spa.config.ts',
      rfcRef: 'v2.46',
      allFiles: true,
      govCli: 'npx --yes @build-once-spa/governance@0.19.2',
    });

    const emittedKeys = [...rendered.matchAll(/^ {6}([a-z0-9-]+):/gm)]
      .map((m) => m[1])
      .filter((k): k is string => typeof k === 'string');
    assert.deepEqual(emittedKeys, ['config-path', 'rfc-ref', 'all-files', 'gov-cli']);

    for (const key of emittedKeys) {
      assert.match(reusableYml, new RegExp(`^ {6}${key}:$`, 'm'));
    }
    assert.ok(
      reusableYml.includes('if [ "${{ inputs.all-files }}" = "true" ]; then EXTRA="$EXTRA --all-files"; fi'),
    );
  });
});
