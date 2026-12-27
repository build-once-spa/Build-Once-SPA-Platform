import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import {
  REQUIRED_PR_TEMPLATE_SECTIONS,
  buildDeployPlan,
  checkRepoQualityContract,
  executeDeployPlan,
  renderPrPreviewComment,
  verifyBrowserSmoke,
} from '../index.ts';
import type { BrowserSmokeObservation, DeployPlan } from '../index.ts';
import {
  checkBareSubpathRedirect,
  checkDeepLinkHtmlRewrite,
  checkPreviewTokenBootstrap,
  checkVersionManifest,
} from '../verify/probes.ts';

describe('deploy-cli workflow validation and sad-path behavior', () => {
  describe('buildDeployPlan and executeDeployPlan', () => {
    it('should reject an empty bucketName when building any deploy plan', () => {
      assert.throws(
        () =>
          buildDeployPlan({
            mode: 'preview',
            distDir: 'dist',
            bucketName: '   ',
            prNumber: 10,
          }),
        /bucketName is required/,
      );
    });

    it('should reject preview plans when prNumber is missing, zero, or non-integer', () => {
      for (const badPr of [undefined, 0, -5, 3.14]) {
        assert.throws(
          () =>
            buildDeployPlan({
              mode: 'preview',
              distDir: 'dist',
              bucketName: 'spa-bucket',
              ...(badPr !== undefined ? { prNumber: badPr } : {}),
            }),
          /positive integer prNumber/,
        );
      }
    });

    it('should reject release plans when releaseId is missing or whitespace', () => {
      assert.throws(
        () =>
          buildDeployPlan({
            mode: 'release',
            distDir: 'dist',
            bucketName: 'spa-bucket',
            releaseId: '   ',
          }),
        /non-empty releaseId/,
      );
    });

    it('should omit CloudFront invalidation step and target URLs when distributionId and siteUrl are omitted', () => {
      const preview = buildDeployPlan({
        mode: 'preview',
        distDir: 'dist',
        bucketName: 'spa-bucket',
        prNumber: 12,
      });
      assert.equal(preview.steps.length, 3);
      assert.equal(preview.targetUrl, undefined);
      assert.equal(preview.manifestUrl, undefined);

      const release = buildDeployPlan({
        mode: 'release',
        distDir: 'dist',
        bucketName: 'spa-bucket',
        releaseId: 'v1.0.0',
      });
      assert.equal(release.steps.length, 6);
      assert.equal(release.targetUrl, undefined);
    });

    it('should skip executing steps when executeDeployPlan is called with dryRun true', () => {
      const plan = buildDeployPlan({
        mode: 'preview',
        distDir: 'dist',
        bucketName: 'spa-bucket',
        prNumber: 12,
      });

      assert.doesNotThrow(() => executeDeployPlan(plan, { dryRun: true }));
    });

    it('should throw a descriptive error when an executed deploy step exits non-zero or fails to spawn', () => {
      const failingExitPlan: DeployPlan = {
        mode: 'preview',
        invalidationPaths: [],
        steps: [
          {
            description: 'Simulated non-zero exit',
            command: process.execPath as 'aws',
            args: ['-e', 'process.exit(2)'],
          },
        ],
      };

      assert.throws(
        () => executeDeployPlan(failingExitPlan),
        /Step failed \(Simulated non-zero exit\) with exit code 2/,
      );

      const missingBinaryCmd: string = 'nonexistent-cli-binary-xyz-99999';
      const missingBinaryPlan: DeployPlan = {
        mode: 'preview',
        invalidationPaths: [],
        steps: [
          {
            description: 'Missing binary',
            command: missingBinaryCmd as 'aws',
            args: [],
          },
        ],
      };

      assert.throws(
        () => executeDeployPlan(missingBinaryPlan),
        /Failed to execute nonexistent-cli-binary-xyz-99999/,
      );
    });
  });

  describe('qualityContract', () => {
    it('should render Pending and Failed smoke verification states in renderPrPreviewComment', () => {
      const pending = renderPrPreviewComment({
        previewUrl: 'https://portal.example.com/previews/pr-2/',
        manifestUrl: 'https://portal.example.com/previews/pr-2/version.json',
        commitSha: '1122334455',
      });
      assert.match(pending, /Smoke Verification:\*\* Pending/);
      assert.match(pending, /14 days/);

      const failed = renderPrPreviewComment({
        previewUrl: 'https://portal.example.com/previews/pr-2/',
        manifestUrl: 'https://portal.example.com/previews/pr-2/version.json',
        commitSha: '1122334455',
        retentionDays: 3,
        verified: false,
      });
      assert.match(failed, /Smoke Verification:\*\* Failed/);
      assert.match(failed, /3 days/);
    });

    it('should report all required sections missing when .github/PULL_REQUEST_TEMPLATE.md is absent', async () => {
      const emptyRepo = await fs.mkdtemp(path.join(os.tmpdir(), 'bosp-empty-repo-'));
      try {
        const result = await checkRepoQualityContract(emptyRepo);
        assert.equal(result.ok, false);
        assert.deepEqual(result.missingSections, [...REQUIRED_PR_TEMPLATE_SECTIONS]);
      } finally {
        await fs.rm(emptyRepo, { recursive: true, force: true });
      }
    });
  });

  describe('verifyBrowserSmoke edge cases', () => {
    it('should fail browser-dom-render when rendered body text is empty', async () => {
      const report = await verifyBrowserSmoke({
        url: 'https://portal.example.com/',
        runner: async () => ({
          engine: 'custom',
          finalUrl: 'https://portal.example.com/',
          title: '',
          bodyText: '   ',
          selectorFound: true,
          consoleErrors: [],
          pageErrors: [],
          failedResponses: [],
        }),
      });

      assert.equal(report.ok, false);
      const domCheck = report.checks.find((c) => c.name === 'browser-dom-render');
      assert.ok(domCheck);
      assert.equal(domCheck.ok, false);
      assert.match(domCheck.detail, /document body is empty/);
    });

    it('should fail browser-dom-render when expectText is missing while selector is found', async () => {
      const report = await verifyBrowserSmoke({
        url: 'https://portal.example.com/',
        expectText: 'Expected Heading',
        runner: async () => ({
          engine: 'custom',
          finalUrl: 'https://portal.example.com/',
          title: 'SPA',
          bodyText: 'Different Content',
          selectorFound: true,
          consoleErrors: [],
          pageErrors: [],
          failedResponses: [],
        }),
      });

      assert.equal(report.ok, false);
      const domCheck = report.checks.find((c) => c.name === 'browser-dom-render');
      assert.ok(domCheck);
      assert.equal(domCheck.ok, false);
      assert.match(domCheck.detail, /Expected text "Expected Heading" not found/);
    });

    it('should ignore favicon 404 by default and flag it when ignoreFavicon404 is false', async () => {
      const baseObservation: BrowserSmokeObservation = {
        engine: 'custom',
        finalUrl: 'https://portal.example.com/',
        title: 'SPA',
        bodyText: 'Loaded',
        selectorFound: true,
        consoleErrors: [],
        pageErrors: [],
        failedResponses: [{ url: 'https://portal.example.com/favicon.ico', status: 404 }],
      };

      const ignored = await verifyBrowserSmoke({
        url: 'https://portal.example.com/',
        runner: async () => baseObservation,
      });
      assert.equal(ignored.ok, true);

      const strict = await verifyBrowserSmoke({
        url: 'https://portal.example.com/',
        ignoreFavicon404: false,
        runner: async () => baseObservation,
      });
      assert.equal(strict.ok, false);
    });

    it('should return engine unavailable when runner resolves to null', async () => {
      const report = await (Reflect.apply(verifyBrowserSmoke, undefined, [
        { url: 'https://portal.example.com/', runner: async () => null },
      ]) as ReturnType<typeof verifyBrowserSmoke>);

      assert.equal(report.ok, false);
      assert.equal(report.engine, 'unavailable');
      assert.equal(report.checks[0]?.name, 'browser-engine');
    });
  });

  describe('verify HTTP probes sad paths', () => {
    it('should report failure details for non-200 manifest, invalid manifest JSON, SHA mismatch, bad redirect, and bad deep-link', async () => {
      const server = http.createServer((req, res) => {
        if (req.url === '/missing/version.json') {
          res.writeHead(404);
          res.end('Not found');
          return;
        }
        if (req.url === '/corrupt/version.json') {
          res.writeHead(200, { 'content-type': 'application/json' });
          res.end(JSON.stringify({ releaseId: 'only-id' }));
          return;
        }
        if (req.url === '/mismatch/version.json') {
          res.writeHead(200, { 'content-type': 'application/json' });
          res.end(
            JSON.stringify({
              releaseId: 'v1',
              commitSha: '11111111aaaa',
              ref: 'main',
              builtAt: '2026-12-15T00:00:00.000Z',
            }),
          );
          return;
        }
        if (req.url?.startsWith('/previews/pr-1')) {
          res.writeHead(200, { 'content-type': 'text/plain' });
          res.end('no redirect');
          return;
        }
        res.writeHead(500, { 'content-type': 'application/json' });
        res.end('{}');
      });

      await new Promise<void>((resolve) => {
        server.listen(0, '127.0.0.1', resolve);
      });
      const address = server.address();
      assert.ok(address && typeof address !== 'string');
      const origin = `http://127.0.0.1:${address.port}`;

      try {
        const missing = await checkVersionManifest({
          targetUrl: `${origin}/missing/`,
          requestHeaders: {},
        });
        assert.equal(missing.check.ok, false);
        assert.match(missing.check.detail, /got 404/);

        const corrupt = await checkVersionManifest({
          targetUrl: `${origin}/corrupt/`,
          requestHeaders: {},
        });
        assert.equal(corrupt.check.ok, false);

        const mismatch = await checkVersionManifest({
          targetUrl: `${origin}/mismatch/`,
          expectedSha: 'ffffffff',
          requestHeaders: {},
        });
        assert.equal(mismatch.check.ok, false);
        assert.match(mismatch.check.detail, /SHA mismatch/);

        const badRedirect = await checkBareSubpathRedirect({
          origin,
          normalizedPath: '/previews/pr-1/',
          requestHeaders: {},
        });
        assert.equal(badRedirect.ok, false);

        const badBootstrap = await checkPreviewTokenBootstrap({
          origin,
          normalizedPath: '/previews/pr-1/',
          targetUrl: `${origin}/previews/pr-1/`,
          isSubpathMount: true,
          previewToken: 'tok-123',
          requestHeaders: {},
        });
        assert.equal(badBootstrap.ok, false);

        const badDeep = await checkDeepLinkHtmlRewrite({
          deepUrl: `${origin}/deep/broken`,
          requestHeaders: {},
        });
        assert.equal(badDeep.ok, false);
      } finally {
        await new Promise((resolve) => server.close(resolve));
      }
    });
  });
});
