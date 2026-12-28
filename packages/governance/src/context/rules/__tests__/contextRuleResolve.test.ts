import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { DEFAULT_AI_CONTEXT_CONFIG } from '#config/defaults/governanceDefaults.ts';
import { FALLBACK_RFC_MANIFEST } from '#rfc/rfcFallbackManifest.ts';
import { resolveContextRule } from '../contextRuleResolve.ts';

describe('resolveContextRule', () => {
  it('resolves registry rules by ID/alias and RFC-* manifest rules cleanly', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-rule-res-'));
    try {
      fs.mkdirSync(path.join(dir, '.ai/modules'), { recursive: true });
      fs.mkdirSync(path.join(dir, 'rules'), { recursive: true });
      fs.writeFileSync(path.join(dir, '.ai/core.md'), '# Core\n');
      fs.writeFileSync(path.join(dir, '.ai/modules/style.md'), '---\ndescription: Style\n---\n<!-- rule:no-any -->\nNever use any.\n');
      fs.writeFileSync(path.join(dir, 'rules/registry.json'), JSON.stringify({
        rules: [{
          id: 'CORE-NO-ANY', scope: 'global', tier: 'MUST', title: 'No any',
          cues: ['PRE-EDIT'], module: 'style', anchor: 'no-any', aliases: ['OLD-ANY'],
        }],
      }));

      const settings = {
        ...DEFAULT_AI_CONTEXT_CONFIG,
        rules: { scope: 'global' as const, registryPath: 'rules/registry.json', digest: { enabled: true, verbatimIds: [] } },
      };

      const regRes = await resolveContextRule({ rootDir: dir, settings, rfcScoreRef: 'v2.48', requestedId: 'OLD-ANY' });
      assert.equal(regRes.ok, true);
      assert.equal(regRes.data?.canonicalId, 'CORE-NO-ANY');
      assert.match(regRes.data?.text ?? '', /Never use any/);

      const rfcRes = await resolveContextRule({
        rootDir: dir,
        settings,
        rfcScoreRef: 'v2.48',
        requestedId: 'RFC-001-TS-NO-ANY',
        compact: true,
        loadManifest: async () => ({ manifest: FALLBACK_RFC_MANIFEST, source: 'mock', sourceMode: 'local' }),
      });
      assert.equal(rfcRes.ok, true);
      assert.match(rfcRes.rawText ?? '', /RESOLVED RFC-001-TS-NO-ANY/);

      const missing = await resolveContextRule({ rootDir: dir, settings, rfcScoreRef: 'v2.48', requestedId: 'MISSING' });
      assert.equal(missing.ok, false);
      assert.equal(missing.statusCode, 404);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
