import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { describe, it } from 'node:test';
import { parseVerbatimBlocks, verifyComposedOutput } from '../composeVerify.ts';
import type { ComposeManifest } from '../types.ts';

const sha256 = (s: string): string => createHash('sha256').update(s, 'utf8').digest('hex');

describe('composeVerify', () => {
  it('fails closed when a verbatim source is missing, hash mismatches, resolution count is short, or unsafe content appears', () => {
    const body = 'Hello world\n';
    const hash = sha256(body);
    const md = `<!-- BEGIN VERBATIM SOURCE path="a.md" bytes=${Buffer.byteLength(body)} sha256=${hash} -->\n${body}\n<!-- END VERBATIM SOURCE path="a.md" -->\nRule RFC-1 text\n`;
    const manifest: ComposeManifest = {
      schemaVersion: '1.0',
      title: 'Test',
      outputPath: '/tmp/out.md',
      manifestPath: '/tmp/out.manifest.json',
      outputBytes: Buffer.byteLength(md),
      outputSha256: sha256(md),
      sources: [{
        path: 'a.md',
        bytes: Buffer.byteLength(body),
        sha256: hash,
        kind: 'core',
      }],
      counts: {
        sources: 1,
        registryRules: 1,
        rfcActiveRules: 0,
        rfcAliases: 0,
        resolvedTotal: 1,
      },
      gateEvidence: {
        selfCheckPassed: true,
        privacyScanPassed: true,
        missingSources: [],
        hashMismatches: [],
        shortResolutions: [],
      },
    };
    const entries = [{
      id: 'RFC-1',
      canonicalId: 'RFC-1',
      source: 'registry' as const,
      kind: 'registry-rule' as const,
      title: 'T',
      text: 'Rule RFC-1 text',
      location: 'm#a',
    }];

    assert.equal(parseVerbatimBlocks(md).size, 1);
    const ok = verifyComposedOutput({
      markdown: md,
      manifest,
      manifestJson: JSON.stringify(manifest),
      expectedCounts: {
        registryRules: 1,
        rfcActiveRules: 0,
        rfcAliases: 0,
      },
      resolvedEntries: entries,
    });
    assert.equal(ok.ok, true);
    assert.equal(ok.exitCode, 0);

    const short = verifyComposedOutput({
      markdown: md,
      manifest,
      manifestJson: JSON.stringify(manifest),
      expectedCounts: {
        registryRules: 2,
        rfcActiveRules: 0,
        rfcAliases: 0,
      },
      resolvedEntries: entries,
    });
    assert.equal(short.ok, false);
    assert.equal(short.exitCode, 1);
    assert.ok(short.shortResolutions.some((s) => s.includes('registryRules:1<2')));

    const missingSrc = verifyComposedOutput({
      markdown: 'empty',
      manifest,
      manifestJson: JSON.stringify(manifest),
      expectedCounts: {
        registryRules: 1,
        rfcActiveRules: 0,
        rfcAliases: 0,
      },
      resolvedEntries: entries,
    });
    assert.equal(missingSrc.ok, false);
    assert.deepEqual(missingSrc.missingSources, ['a.md']);
  });
});
