import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { DEFAULT_AI_CONTEXT_CONFIG } from '#config/defaults/governanceDefaults.ts';
import { FALLBACK_RFC_MANIFEST } from '#rfc/rfcFallbackManifest.ts';
import { compileRuleRegistryFromManifest } from '../liveManifestSync.ts';
import { renderCompiledModuleMarkdown } from '#context/compileBaseContextDefaults.ts';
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
        rules: {
          scope: 'global' as const,
          registryPath: 'rules/registry.json',
          digest: { enabled: true, verbatimIds: [] },
        },
      };

      const regRes = await resolveContextRule({
        rootDir: dir,
        settings,
        rfcScoreRef: 'v2.48',
        requestedId: 'OLD-ANY',
      });
      assert.equal(regRes.ok, true);
      assert.equal(regRes.data?.canonicalId, 'CORE-NO-ANY');
      assert.match(regRes.data?.text ?? '', /Never use any/);

      const rfcRes = await resolveContextRule({
        rootDir: dir,
        settings,
        rfcScoreRef: 'v2.48',
        requestedId: 'RFC-001-TS-NO-ANY',
        compact: true,
        loadManifest: async () => ({
          manifest: FALLBACK_RFC_MANIFEST,
          source: 'mock',
          sourceMode: 'local',
        }),
      });
      assert.equal(rfcRes.ok, true);
      assert.match(rfcRes.rawText ?? '', /RESOLVED RFC-001-TS-NO-ANY/);

      const missing = await resolveContextRule({
        rootDir: dir,
        settings,
        rfcScoreRef: 'v2.48',
        requestedId: 'MISSING',
      });
      assert.equal(missing.ok, false);
      assert.equal(missing.statusCode, 404);

      fs.mkdirSync(path.join(dir, 'examples'), { recursive: true });
      fs.writeFileSync(
        path.join(dir, 'examples/rfc-001.md'),
        '## RFC-001-TS-NO-ANY\n\n**Counter-Example (Bad):**\n```ts\nlet x: any;\n```\n\n**Example (Good):**\n```ts\nlet x: unknown;\n```\n',
      );
      const manifestWithEx = {
        ...FALLBACK_RFC_MANIFEST,
        rules: FALLBACK_RFC_MANIFEST.rules.map((r) =>
          r.id === 'RFC-001-TS-NO-ANY' ? { ...r, examplesRef: 'examples/rfc-001.md#rfc-001-ts-no-any' } : r,
        ),
      };
      const compiled = compileRuleRegistryFromManifest(manifestWithEx);
      assert.equal(
        compiled.rules.find((r) => r.id === 'RFC-001-TS-NO-ANY')?.examplesRef,
        'examples/rfc-001.md#rfc-001-ts-no-any',
      );

      const rfcWithEx = await resolveContextRule({
        rootDir: dir,
        settings,
        rfcScoreRef: 'v2.48',
        requestedId: 'RFC-001-TS-NO-ANY',
        examples: true,
        loadManifest: async () => ({
          manifest: manifestWithEx,
          source: path.join(dir, 'rules/rfc-manifest.json'),
          sourceMode: 'local',
        }),
      });
      assert.equal(rfcWithEx.ok, true);
      assert.equal(rfcWithEx.data?.examples?.ok, true);
      assert.match(rfcWithEx.rawText ?? '', /Counter-Example \(Bad\)/);

      const noExRef = await resolveContextRule({
        rootDir: dir,
        settings,
        rfcScoreRef: 'v2.48',
        requestedId: 'RFC-001-NO-EMPTY-CATCH',
        examples: true,
        loadManifest: async () => ({
          manifest: manifestWithEx,
          source: path.join(dir, 'rules/rfc-manifest.json'),
          sourceMode: 'local',
        }),
      });
      assert.equal(noExRef.ok, true);
      assert.equal(noExRef.data?.examples?.ok, false);
      if (noExRef.data?.examples && !noExRef.data.examples.ok) {
        assert.equal(noExRef.data.examples.reason, 'no-examples-ref');
      }

      const manifestNoFlags = await resolveContextRule({
        rootDir: dir,
        settings,
        rfcScoreRef: 'v2.48',
        requestedId: 'RFC-001-TS-NO-ANY',
        loadManifest: async () => ({
          manifest: manifestWithEx,
          source: 'mock',
          sourceMode: 'local',
        }),
      });
      assert.equal(manifestNoFlags.data?.examplesRef, 'examples/rfc-001.md#rfc-001-ts-no-any');
      assert.match(manifestNoFlags.rawText ?? '', /Fix: .*\nExamples: examples\/rfc-001\.md#rfc-001-ts-no-any/);

      const manifestCompact = await resolveContextRule({
        rootDir: dir,
        settings,
        rfcScoreRef: 'v2.48',
        requestedId: 'RFC-001-TS-NO-ANY',
        compact: true,
        loadManifest: async () => ({
          manifest: manifestWithEx,
          source: 'mock',
          sourceMode: 'local',
        }),
      });
      assert.equal(manifestCompact.data?.examplesRef, 'examples/rfc-001.md#rfc-001-ts-no-any');
      assert.match(manifestCompact.rawText ?? '', /\nExamples: examples\/rfc-001\.md#rfc-001-ts-no-any$/);

      const compiledMd = renderCompiledModuleMarkdown(
        { name: 'engineering-contracts', description: 'Strict typing' },
        [{
          id: 'RFC-001-TS-NO-ANY',
          scope: 'global',
          tier: 'MUST',
          title: 'No any',
          cues: ['PRE-EDIT'],
          module: 'engineering-contracts',
          anchor: 'RFC-001-TS-NO-ANY',
          why: 'Safety',
          fixSuggestion: 'Use unknown',
          examplesRef: 'examples/rfc-001.md#rfc-001-ts-no-any',
        }],
      );
      assert.match(compiledMd, /- \*\*Fix:\*\* Use unknown\n- \*\*Examples:\*\* `examples\/rfc-001\.md#rfc-001-ts-no-any`/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
