import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createGovernanceServices } from '#cli/core/router.ts';
import { handleTicketDelivery } from '../deliveryController.ts';

describe('deliveryController', () => {
  it('validates flags and delegates issue delivery transitions via injected service', async () => {
    const missingRepo = await handleTicketDelivery({
      command: 'ticket-delivery',
      flags: { event: 'pr-merged' },
      cwd: '.',
      services: createGovernanceServices(),
    });
    assert.equal(missingRepo.statusCode, 400);

    const badResolve = await handleTicketDelivery({
      command: 'ticket-delivery',
      flags: {
        event: 'pr-opened',
        repo: 'acme/web',
        issues: '1',
        'resolve-closing-prs': true,
      },
      cwd: '.',
      services: createGovernanceServices(),
    });
    assert.equal(badResolve.statusCode, 400);

    const okRes = await handleTicketDelivery({
      command: 'ticket-delivery',
      flags: {
        event: 'pr-merged',
        repo: 'acme/web',
        issues: '7',
        'dry-run': true,
      },
      cwd: '.',
      services: createGovernanceServices({
        applyDeliveryTransitionToGithub: async () => ({
          ok: true,
          event: 'pr-merged',
          repo: 'acme/web',
          dryRun: true,
          results: [],
        }),
      }),
    });
    assert.equal(okRes.ok, true);

    let capturedAutoVerify = false;
    let capturedDeliveryMode: string | undefined;
    const mergeTerminalRes = await handleTicketDelivery({
      command: 'ticket-delivery',
      flags: {
        event: 'pr-merged',
        repo: 'acme/docs',
        issues: '12',
        'auto-verify-on-merge': true,
        'delivery-mode': 'merge-terminal',
      },
      cwd: '.',
      services: createGovernanceServices({
        applyDeliveryTransitionToGithub: async (opts) => {
          capturedAutoVerify = Boolean(opts.autoVerifyOnMerge);
          capturedDeliveryMode = opts.deliveryMode;
          return {
            ok: true,
            event: 'pr-merged',
            repo: 'acme/docs',
            dryRun: false,
            results: [],
          };
        },
      }),
    });
    assert.equal(mergeTerminalRes.ok, true);
    assert.equal(capturedAutoVerify, true);
    assert.equal(capturedDeliveryMode, 'merge-terminal');
  });
});
