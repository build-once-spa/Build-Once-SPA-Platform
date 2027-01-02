import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createServices } from '#deploy-cli/services/createServices';
import { verifyController } from '../verifyController.ts';

describe('deploy-cli controllers verifyController', () => {
  it('validates platform, retry, and browser-engine flags before calling verifyLiveDeployment', async () => {
    const deps = await createServices({
      verifyLiveDeployment: async (opts) => ({
        ok: true,
        targetUrl: opts.url,
        checks: [{ name: 'version-manifest', ok: true, detail: 'ok' }],
      }),
    });

    assert.equal((await verifyController({
      command: 'verify',
      flags: {},
      cwd: process.cwd(),
      dependencies: deps,
    })).statusCode, 400);
    assert.equal((await verifyController({
      command: 'verify',
      flags: { url: 'https://x.com', platform: 'bad' },
      cwd: process.cwd(),
      dependencies: deps,
    })).statusCode, 400);
    assert.equal((await verifyController({
      command: 'verify',
      flags: { url: 'https://x.com', 'retry-attempts': '999' },
      cwd: process.cwd(),
      dependencies: deps,
    })).statusCode, 400);
    assert.equal((await verifyController({
      command: 'verify',
      flags: {
        url: 'https://x.com',
        browser: true,
        'browser-engine': 'bad',
      },
      cwd: process.cwd(),
      dependencies: deps,
    })).statusCode, 400);

    const ok = await verifyController({
      command: 'verify',
      flags: {
        url: 'https://x.com',
        platform: 'cloudfront',
        'retry-attempts': '2',
        'retry-delay-ms': '0',
      },
      cwd: process.cwd(),
      dependencies: deps,
    });
    assert.equal(ok.statusCode, 200);
  });
});
