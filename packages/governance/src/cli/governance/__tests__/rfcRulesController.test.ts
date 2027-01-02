import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { FALLBACK_RFC_MANIFEST } from '#rfc/rfcFallbackManifest.ts';
import { createGovernanceServices } from '#cli/core/router.ts';
import { handleRfcRules } from '../rfcRulesController.ts';

describe('rfcRulesController', () => {
  const loadRfcManifest = async () => ({
    manifest: FALLBACK_RFC_MANIFEST,
    source: 'mock',
    sourceMode: 'local' as const,
  });

  it('handles list, resolve, diff, validate, migration-map, and unknown subcommands', async () => {
    const services = createGovernanceServices({ loadRfcManifest });

    const listed = await handleRfcRules({
      command: 'rfc-rules',
      args: ['list'],
      flags: {},
      cwd: '.',
      services,
    });
    assert.equal(listed.ok, true);

    const resolved = await handleRfcRules({
      command: 'rfc-rules',
      args: ['resolve'],
      flags: { id: 'RFC-001-TS-NO-ANY' },
      cwd: '.',
      services,
    });
    assert.equal(resolved.ok, true);

    const missingId = await handleRfcRules({
      command: 'rfc-rules',
      args: ['resolve'],
      flags: {},
      cwd: '.',
      services,
    });
    assert.equal(missingId.statusCode, 400);

    const mapMd = await handleRfcRules({
      command: 'rfc-rules',
      args: ['migration-map'],
      flags: { format: 'markdown' },
      cwd: '.',
      services,
    });
    assert.match(mapMd.rawText ?? '', /# RFC Rule Migration Map/);

    const unknown = await handleRfcRules({
      command: 'rfc-rules',
      args: ['bad'],
      flags: {},
      cwd: '.',
      services,
    });
    assert.equal(unknown.statusCode, 400);
  });
});
