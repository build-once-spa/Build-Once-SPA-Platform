import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { getOptionalFlag, getRequiredFlag } from '../controllers/flagUtils.ts';
import {
  CLI_USAGE_TEXT,
  applyCliMiddleware,
  createFailedResponse,
  createServices,
  createSuccessfulResponse,
  dispatchCliCommand,
  injectDependencies,
  parseCliFlags,
} from '../index.ts';
import type {
  CliCommandEvent,
  CliMiddleware,
  CliServices,
  DeployPlan,
  DeployPlanOptions,
  RenderPrCommentInput,
  VerifyDeploymentOptions,
} from '../index.ts';

describe('deploy-cli router, middleware DI, and controllers', () => {
  describe('parseCliFlags', () => {
    it('should parse value flags and boolean switches cleanly', () => {
      const flags = parseCliFlags([
        '--mode',
        'preview',
        '--pr',
        '142',
        '--dry-run',
        '--bucket',
        'my-bucket',
      ]);

      assert.deepEqual(flags, {
        mode: 'preview',
        pr: '142',
        'dry-run': true,
        bucket: 'my-bucket',
      });
    });

    it('should ignore positional tokens and treat trailing flags as boolean true', () => {
      const flags = parseCliFlags([
        'positional-ignored',
        '--browser',
        '--verified',
      ]);

      assert.deepEqual(flags, {
        browser: true,
        verified: true,
      });
    });
  });

  describe('flagUtils', () => {
    it('should return trimmed value for getRequiredFlag when string flag is non-empty', () => {
      assert.equal(getRequiredFlag({ bucket: '  spa-bucket  ' }, 'bucket'), 'spa-bucket');
    });

    it('should return null for getRequiredFlag when flag is missing, boolean, or whitespace', () => {
      assert.equal(getRequiredFlag({}, 'bucket'), null);
      assert.equal(getRequiredFlag({ bucket: true }, 'bucket'), null);
      assert.equal(getRequiredFlag({ bucket: '   ' }, 'bucket'), null);
    });

    it('should return trimmed value or undefined for getOptionalFlag', () => {
      assert.equal(getOptionalFlag({ tag: '  v1.2.3 ' }, 'tag'), 'v1.2.3');
      assert.equal(getOptionalFlag({ tag: '   ' }, 'tag'), undefined);
      assert.equal(getOptionalFlag({ tag: true }, 'tag'), undefined);
      assert.equal(getOptionalFlag({}, 'tag'), undefined);
    });
  });

  describe('response envelope helpers', () => {
    it('should build a uniform success envelope with default 200 and custom status codes', () => {
      const defaultOk = createSuccessfulResponse('Ready', { ok: true });
      assert.equal(defaultOk.statusCode, 200);
      assert.equal(defaultOk.ok, true);
      assert.deepEqual(defaultOk.body, {
        code: 200,
        type: 'OK',
        message: 'Ready',
        data: { ok: true },
      });

      const created = createSuccessfulResponse('Created', { id: 1 }, 201);
      assert.equal(created.statusCode, 201);
      assert.equal(created.body.code, 201);
      assert.deepEqual(created.body.data, { id: 1 });
    });

    it('should build a uniform failure envelope with default 400 and custom status codes', () => {
      const badReq = createFailedResponse('Invalid Request', 'Missing flag');
      assert.equal(badReq.statusCode, 400);
      assert.equal(badReq.ok, false);
      assert.deepEqual(badReq.body, {
        code: 400,
        type: 'Invalid Request',
        message: 'Missing flag',
      });

      const notFound = createFailedResponse('Unknown Command', 'Not found', 404);
      assert.equal(notFound.statusCode, 404);
      assert.equal(notFound.body.code, 404);
    });
  });

  describe('injectDependencies middleware', () => {
    it('should throw TypeError when dependency factory is not a function', () => {
      assert.throws(
        () => Reflect.apply(injectDependencies, undefined, [null]),
        new TypeError('injectDependencies: getDependencies must be a function'),
      );
    });

    it('should resolve dependencies asynchronously and attach them to the event passed to next', async () => {
      const fakeDeps: CliServices = await createServices();
      let receivedEvent: CliCommandEvent | null = null;
      const middleware = injectDependencies(async () => fakeDeps);

      const res = await middleware(
        { command: 'help', flags: {}, cwd: '/tmp' },
        async (nextEvent) => {
          receivedEvent = nextEvent;
          return createSuccessfulResponse('ok', nextEvent.dependencies);
        },
      );

      assert.equal(res.ok, true);
      assert.ok(receivedEvent);
      assert.equal((receivedEvent as CliCommandEvent).dependencies, fakeDeps);
      assert.equal((receivedEvent as CliCommandEvent).command, 'help');
    });
  });

  describe('applyCliMiddleware', () => {
    it('should execute middleware chain in FIFO order before invoking the controller', async () => {
      const trace: string[] = [];
      const first: CliMiddleware = async (event, next) => {
        trace.push('mw-1:before');
        const result = await next({ ...event, flags: { ...event.flags, step1: 'yes' } });
        trace.push('mw-1:after');
        return result;
      };
      const second: CliMiddleware = async (event, next) => {
        trace.push('mw-2:before');
        return next({ ...event, flags: { ...event.flags, step2: 'yes' } });
      };

      const pipeline = applyCliMiddleware([first, second], async (event) => {
        trace.push('controller');
        return createSuccessfulResponse('done', event.flags);
      });

      const res = await pipeline({ command: 'plan', flags: {}, cwd: '/tmp' });
      assert.equal(res.ok, true);
      assert.deepEqual(trace, ['mw-1:before', 'mw-2:before', 'controller', 'mw-1:after']);
      assert.deepEqual(res.body.data, { step1: 'yes', step2: 'yes' });
    });

    it('should reject when a middleware invokes next() more than once', async () => {
      const buggyMiddleware: CliMiddleware = async (event, next) => {
        await next(event);
        return next(event);
      };

      const pipeline = applyCliMiddleware([buggyMiddleware], async () =>
        createSuccessfulResponse('done', null),
      );

      await assert.rejects(
        () => pipeline({ command: 'help', flags: {}, cwd: '/tmp' }),
        /applyCliMiddleware: next\(\) called multiple times/,
      );
    });
  });

  describe('createServices', () => {
    it('should provide default service functions and preserve defaults when partial overrides are supplied', async () => {
      const defaults = await createServices();
      assert.equal(typeof defaults.stampVersionManifest, 'function');
      assert.equal(typeof defaults.buildDeployPlan, 'function');
      assert.equal(typeof defaults.executeDeployPlan, 'function');
      assert.equal(typeof defaults.verifyLiveDeployment, 'function');
      assert.equal(typeof defaults.renderPrPreviewComment, 'function');
      assert.equal(typeof defaults.checkRepoQualityContract, 'function');

      const customRender = () => 'custom-comment';
      const overridden = await createServices({ renderPrPreviewComment: customRender });
      assert.equal(overridden.renderPrPreviewComment, customRender);
      assert.equal(overridden.buildDeployPlan, defaults.buildDeployPlan);
    });
  });

  describe('dispatchCliCommand', () => {
    describe('help and unknown commands', () => {
      it('should display CLI usage text when no command, help, or --help is passed', async () => {
        for (const argv of [[], ['help'], ['--help']]) {
          const res = await dispatchCliCommand(argv);
          assert.equal(res.ok, true);
          assert.equal(res.statusCode, 200);
          assert.equal(res.rawText, CLI_USAGE_TEXT);
          assert.equal(res.body.data, CLI_USAGE_TEXT);
        }
      });

      it('should return a 404 Unknown Command envelope when command is unrecognized', async () => {
        const res = await dispatchCliCommand(['nonexistent-cmd']);

        assert.equal(res.ok, false);
        assert.equal(res.statusCode, 404);
        assert.equal(res.body.type, 'Unknown Command');
        assert.match(res.body.message, /nonexistent-cmd/);
      });
    });

    describe('stamp command', () => {
      it('should return 400 Invalid Request when required --dist, --sha, or --ref flags are missing', async () => {
        const res = await dispatchCliCommand(['stamp', '--dist', 'dist', '--sha', 'a1b2c3d4']);

        assert.equal(res.ok, false);
        assert.equal(res.statusCode, 400);
        assert.equal(res.body.type, 'Invalid Request');
        assert.match(res.body.message, /--dist, --sha, and --ref/);
      });

      it('should stamp version manifest via injected service and return 201', async () => {
        let captured = null;
        const fakeResult = {
          filePath: 'dist/version.json',
          manifest: {
            releaseId: 'v1.0.0',
            commitSha: 'a1b2c3d4',
            ref: 'main',
            appName: 'tv-app',
            builtAt: '2026-12-15T00:00:00.000Z',
          },
        };

        const res = await dispatchCliCommand(
          [
            'stamp',
            '--dist',
            'dist',
            '--sha',
            'a1b2c3d4',
            '--ref',
            'main',
            '--release-id',
            'v1.0.0',
            '--app-name',
            'tv-app',
          ],
          {
            serviceOverrides: {
              async stampVersionManifest(distDir, input) {
                captured = { distDir, input };
                return fakeResult;
              },
            },
          },
        );

        assert.equal(res.ok, true);
        assert.equal(res.statusCode, 201);
        assert.equal(res.body.message, 'Version manifest stamped');
        assert.deepEqual(res.body.data, fakeResult);
        assert.deepEqual(captured, {
          distDir: 'dist',
          input: {
            commitSha: 'a1b2c3d4',
            ref: 'main',
            releaseId: 'v1.0.0',
            appName: 'tv-app',
          },
        });
      });

      it('should propagate unexpected errors thrown by stampVersionManifest', async () => {
        await assert.rejects(
          () =>
            dispatchCliCommand([
              'stamp',
              '--dist',
              'dist',
              '--sha',
              'a1b2c3d4',
              '--ref',
              'main',
            ], {
              serviceOverrides: {
                async stampVersionManifest() {
                  throw new Error('EACCES: permission denied');
                },
              },
            }),
          /EACCES: permission denied/,
        );
      });
    });

    describe('plan and deploy commands', () => {
      it('should return 400 Invalid Request when required --mode, --dist, or --bucket flags are missing', async () => {
        const res = await dispatchCliCommand(['plan', '--mode', 'preview']);

        assert.equal(res.ok, false);
        assert.equal(res.statusCode, 400);
        assert.equal(res.body.type, 'Invalid Request');
        assert.match(res.body.message, /plan requires --mode, --dist, and --bucket/);
      });

      it('should return 400 Invalid Request when --mode is neither preview nor release', async () => {
        const res = await dispatchCliCommand([
          'deploy',
          '--mode',
          'staging',
          '--dist',
          'dist',
          '--bucket',
          'unit-bucket',
        ]);

        assert.equal(res.ok, false);
        assert.equal(res.statusCode, 400);
        assert.equal(res.body.message, '--mode must be "preview" or "release".');
      });

      it('should generate a preview plan without executing AWS steps for the plan command', async () => {
        let calledWith: DeployPlanOptions | null = null;
        let executeCalled = false;

        const res = await dispatchCliCommand(
          [
            'plan',
            '--mode',
            'preview',
            '--dist',
            'dist',
            '--bucket',
            'unit-bucket',
            '--pr',
            '77',
            '--distribution-id',
            'EDIST77',
            '--site-url',
            'https://preview.example.com',
            '--preview-prefix',
            'prs',
          ],
          {
            serviceOverrides: {
              buildDeployPlan(opts) {
                calledWith = opts;
                return {
                  mode: opts.mode,
                  invalidationPaths: ['/prs/pr-77/index.html'],
                  steps: [],
                };
              },
              executeDeployPlan() {
                executeCalled = true;
              },
            },
          },
        );

        assert.equal(res.ok, true);
        assert.equal(res.statusCode, 200);
        assert.equal(res.body.message, 'Deploy plan generated');
        assert.equal(executeCalled, false);
        assert.ok(calledWith);
        const resolvedCall = calledWith as DeployPlanOptions;
        assert.equal(resolvedCall.prNumber, 77);
        assert.equal(resolvedCall.bucketName, 'unit-bucket');
        assert.equal(resolvedCall.distributionId, 'EDIST77');
        assert.equal(resolvedCall.previewPrefix, 'prs');
      });

      it('should skip executeDeployPlan when deploy is invoked with --dry-run', async () => {
        let executeCalled = false;
        let builtOpts: DeployPlanOptions | null = null;

        const res = await dispatchCliCommand(
          [
            'deploy',
            '--mode',
            'release',
            '--dist',
            'dist',
            '--bucket',
            'prod-bucket',
            '--release-id',
            'v2.0.0',
            '--release-prefix',
            'rel',
            '--dry-run',
          ],
          {
            serviceOverrides: {
              buildDeployPlan(opts) {
                builtOpts = opts;
                return { mode: 'release', invalidationPaths: ['/index.html'], steps: [] };
              },
              executeDeployPlan() {
                executeCalled = true;
              },
            },
          },
        );

        assert.equal(res.ok, true);
        assert.equal(res.body.message, 'Deploy plan generated');
        assert.equal(executeCalled, false);
        assert.ok(builtOpts);
        const resolvedOpts = builtOpts as DeployPlanOptions;
        assert.equal(resolvedOpts.releaseId, 'v2.0.0');
        assert.equal(resolvedOpts.releasePrefix, 'rel');
      });

      it('should invoke executeDeployPlan for live deploy commands and return Deploy plan executed', async () => {
        let executedPlan: DeployPlan | null = null;
        const fakePlan: DeployPlan = {
          mode: 'release',
          invalidationPaths: ['/index.html'],
          steps: [],
        };

        const res = await dispatchCliCommand(
          [
            'deploy',
            '--mode',
            'release',
            '--dist',
            'dist',
            '--bucket',
            'prod-bucket',
            '--release-id',
            'v2.1.0',
          ],
          {
            serviceOverrides: {
              buildDeployPlan() {
                return fakePlan;
              },
              executeDeployPlan(plan) {
                executedPlan = plan;
              },
            },
          },
        );

        assert.equal(res.ok, true);
        assert.equal(res.statusCode, 200);
        assert.equal(res.body.message, 'Deploy plan executed');
        assert.equal(executedPlan, fakePlan);
      });

      it('should propagate unexpected errors thrown by executeDeployPlan', async () => {
        await assert.rejects(
          () =>
            dispatchCliCommand(
              [
                'deploy',
                '--mode',
                'release',
                '--dist',
                'dist',
                '--bucket',
                'b',
                '--release-id',
                'v1',
              ],
              {
                serviceOverrides: {
                  buildDeployPlan() {
                    return { mode: 'release', invalidationPaths: [], steps: [] };
                  },
                  executeDeployPlan() {
                    throw new Error('AWS CLI exited with code 255');
                  },
                },
              },
            ),
          /AWS CLI exited with code 255/,
        );
      });
    });

    describe('verify command', () => {
      it('should return 400 Invalid Request when --url flag is missing', async () => {
        const res = await dispatchCliCommand(['verify', '--expected-sha', 'abc12345']);

        assert.equal(res.ok, false);
        assert.equal(res.statusCode, 400);
        assert.equal(res.body.message, 'verify requires --url flag.');
      });

      it('should run HTTP-only verification without browserSmoke when --browser is omitted', async () => {
        let captured: VerifyDeploymentOptions | null = null;
        const report = { ok: true, targetUrl: 'https://portal.example.com/', checks: [] };

        const res = await dispatchCliCommand(
          [
            'verify',
            '--url',
            'https://portal.example.com/previews/pr-9/',
            '--expected-sha',
            'deadbeef',
            '--deep-link',
            '/items/42',
            '--preview-token',
            'tok-1',
          ],
          {
            serviceOverrides: {
              async verifyLiveDeployment(opts) {
                captured = opts;
                return report;
              },
            },
          },
        );

        assert.equal(res.ok, true);
        assert.equal(res.statusCode, 200);
        assert.equal(res.body.message, 'Deployment verification succeeded');
        assert.deepEqual(res.body.data, report);
        assert.ok(captured);
        const resolvedCaptured = captured as VerifyDeploymentOptions;
        assert.equal(resolvedCaptured.browserSmoke, undefined);
        assert.equal(resolvedCaptured.expectedSha, 'deadbeef');
        assert.equal(resolvedCaptured.deepLinkPath, '/items/42');
        assert.equal(resolvedCaptured.previewToken, 'tok-1');
      });

      it('should forward browserSmoke options with default engine auto and explicit overrides when --browser is set', async () => {
        const capturedCalls: VerifyDeploymentOptions[] = [];
        const serviceOverrides: Partial<CliServices> = {
          async verifyLiveDeployment(opts) {
            capturedCalls.push(opts);
            return { ok: true, targetUrl: opts.url, checks: [] };
          },
        };

        await dispatchCliCommand(
          ['verify', '--url', 'https://portal.example.com/', '--browser'],
          { serviceOverrides },
        );
        await dispatchCliCommand(
          [
            'verify',
            '--url',
            'https://portal.example.com/',
            '--browser',
            '--browser-engine',
            'chrome',
            '--expect-selector',
            '#app',
            '--expect-text',
            'Ready',
          ],
          { serviceOverrides },
        );

        assert.deepEqual(capturedCalls[0]?.browserSmoke, {
          engine: 'auto',
        });
        assert.deepEqual(capturedCalls[1]?.browserSmoke, {
          engine: 'chrome',
          expectSelector: '#app',
          expectText: 'Ready',
        });
      });

      it('should return 422 Verification Failed with report payload when verification checks fail', async () => {
        const failedReport = {
          ok: false,
          targetUrl: 'https://portal.example.com/',
          checks: [{ name: 'version-manifest', ok: false, detail: 'SHA mismatch' }],
        };

        const res = await dispatchCliCommand(['verify', '--url', 'https://portal.example.com/'], {
          serviceOverrides: {
            async verifyLiveDeployment() {
              return failedReport;
            },
          },
        });

        assert.equal(res.ok, false);
        assert.equal(res.statusCode, 422);
        assert.equal(res.body.type, 'Verification Failed');
        assert.deepEqual(res.body.data, failedReport);
      });

      it('should propagate unexpected network errors thrown by verifyLiveDeployment', async () => {
        await assert.rejects(
          () =>
            dispatchCliCommand(['verify', '--url', 'https://portal.example.com/'], {
              serviceOverrides: {
                async verifyLiveDeployment() {
                  throw new Error('ECONNREFUSED');
                },
              },
            }),
          /ECONNREFUSED/,
        );
      });
    });

    describe('pr-comment command', () => {
      it('should return 400 Invalid Request when --preview-url, --manifest-url, or --sha is missing', async () => {
        const res = await dispatchCliCommand([
          'pr-comment',
          '--preview-url',
          'https://portal.example.com/previews/pr-1/',
        ]);

        assert.equal(res.ok, false);
        assert.equal(res.statusCode, 400);
        assert.match(res.body.message, /--preview-url, --manifest-url, and --sha/);
      });

      it('should render markdown comment with optional retentionDays and verified flags', async () => {
        let captured = null;

        const res = await dispatchCliCommand(
          [
            'pr-comment',
            '--preview-url',
            'https://portal.example.com/previews/pr-5/',
            '--manifest-url',
            'https://portal.example.com/previews/pr-5/version.json',
            '--sha',
            '1234567890abcdef',
            '--retention-days',
            '7',
            '--verified',
          ],
          {
            serviceOverrides: {
              renderPrPreviewComment(input) {
                captured = input;
                return '<!-- marker -->\n### Live Preview';
              },
            },
          },
        );

        assert.equal(res.ok, true);
        assert.equal(res.statusCode, 200);
        assert.equal(res.rawText, '<!-- marker -->\n### Live Preview');
        assert.equal(res.body.data, '<!-- marker -->\n### Live Preview');
        assert.deepEqual(captured, {
          previewUrl: 'https://portal.example.com/previews/pr-5/',
          manifestUrl: 'https://portal.example.com/previews/pr-5/version.json',
          commitSha: '1234567890abcdef',
          retentionDays: 7,
          verified: true,
        });
      });

      it('should leave retentionDays and verified undefined when optional flags are omitted', async () => {
        let captured: RenderPrCommentInput | null = null;

        await dispatchCliCommand(
          [
            'pr-comment',
            '--preview-url',
            'https://portal.example.com/previews/pr-6/',
            '--manifest-url',
            'https://portal.example.com/previews/pr-6/version.json',
            '--sha',
            'abcdef1234567890',
          ],
          {
            serviceOverrides: {
              renderPrPreviewComment(input) {
                captured = input;
                return 'markdown';
              },
            },
          },
        );

        assert.ok(captured);
        const resolvedCaptured = captured as RenderPrCommentInput;
        assert.equal(resolvedCaptured.retentionDays, undefined);
        assert.equal(resolvedCaptured.verified, undefined);
      });
    });

    describe('check-quality command', () => {
      it('should default root directory to options.cwd when --root is omitted and return 200 on pass', async () => {
        let checkedRoot = null;

        const res = await dispatchCliCommand(['check-quality'], {
          cwd: '/tmp/sample-repo',
          serviceOverrides: {
            async checkRepoQualityContract(root) {
              checkedRoot = root;
              return {
                ok: true,
                templatePath: `${root}/.github/PULL_REQUEST_TEMPLATE.md`,
                missingSections: [],
              };
            },
          },
        });

        assert.equal(res.ok, true);
        assert.equal(res.statusCode, 200);
        assert.equal(checkedRoot, '/tmp/sample-repo');
      });

      it('should use explicit --root override and return 422 Quality Contract Failed when checks fail', async () => {
        let checkedRoot = null;
        const failed = {
          ok: false,
          templatePath: '/custom/repo/.github/PULL_REQUEST_TEMPLATE.md',
          missingSections: ['PR Checklist'],
        };

        const res = await dispatchCliCommand(['check-quality', '--root', '/custom/repo'], {
          serviceOverrides: {
            async checkRepoQualityContract(root) {
              checkedRoot = root;
              return failed;
            },
          },
        });

        assert.equal(res.ok, false);
        assert.equal(res.statusCode, 422);
        assert.equal(res.body.type, 'Quality Contract Failed');
        assert.equal(checkedRoot, '/custom/repo');
        assert.deepEqual(res.body.data, failed);
      });
    });
  });
});
