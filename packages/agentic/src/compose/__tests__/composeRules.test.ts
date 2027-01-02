import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { resolveComposeConfig } from '../composeConfig.ts';
import { renderComposedMarkdown } from '../composeRender.ts';
import { resolveComposeRulesInProcess } from '../composeRules.ts';

describe('composeRules', () => {
  it('resolves global + workspace registry rules and RFC active rules + aliases in-process', async () => {
    const resolved = resolveComposeConfig({ rootDir: '/tmp/compose-rules' });
    const outcome = await resolveComposeRulesInProcess({
      rootDir: '/tmp/compose-rules',
      settings: {
        extends: [],
        sourceDir: '.ai',
        coreFile: 'core.md',
        modulesDir: 'modules',
        environmentFile: 'modules/environment.md',
        targets: [],
        budgets: { alwaysLoadedBytes: 16384 },
        rfc: {},
        handoff: { path: '.ai/handoff.md', repos: [], staleEnvDays: 30 },
        rules: {
          registryPath: 'rules.json',
          scope: 'global',
          digest: { enabled: true, verbatimIds: [] },
        },
        bundle: null,
        duplicates: null,
        coverage: null,
        hooks: null,
        install: null,
      },
      rfcScoreRef: 'v2.49',
      sources: {
        core: '# Core\n',
        modules: [{
          name: 'mod',
          description: 'desc',
          body: '<!-- rule:ANCHOR-1 -->\n<!-- rule:ANCHOR-1B -->\nRule body 1\n<!-- rule:ANCHOR-2 -->\nRule body 2\n',
        }],
        environment: [],
        ruleRegistry: {
          path: 'rules.json',
          raw: JSON.stringify({
            schemaVersion: '1.0',
            rules: [
              {
                id: 'GLOB-1',
                scope: 'global',
                tier: 'MUST',
                title: 'Global rule',
                cues: ['ALWAYS'],
                module: 'mod',
                anchor: 'ANCHOR-1',
              },
              {
                id: 'WS-1',
                scope: 'workspace',
                tier: 'SHOULD',
                title: 'Workspace rule',
                cues: ['ALWAYS'],
                module: 'mod',
                anchor: 'ANCHOR-2',
              },
            ],
          }),
        },
      },
      resolved,
      sanitize: (v) => v,
      loadManifest: async () => ({
        source: 'mock',
        sourceMode: 'local',
        manifest: {
          schemaVersion: '1.0',
          version: 'v2.49',
          name: 'mock-rfcs',
          defaultThresholds: { failUnder: 85, warnUnder: 95, failOnMust: true },
          rules: [
            {
              id: 'RFC-001-ACTIVE',
              rfc: 'RFC-001',
              section: '§5.1',
              title: 'Active RFC Rule',
              docUrl: 'https://example.com/rfc-001',
              tier: 'MUST',
              weight: 10,
              appliesTo: ['**/*.ts'],
              engine: 'ast',
              rubric: 'Must pass.',
              why: 'Safety.',
              fixSuggestion: 'Fix it.',
              lifecycle: 'active',
            },
          ],
          ruleAliases: [
            {
              id: 'RFC-001-OLD-ALIAS',
              canonicalId: 'RFC-001-ACTIVE',
              since: 'v2.40',
              retiredIn: 'v2.49',
              reason: 'Renamed.',
              owner: 'platform',
            },
          ],
        },
      }),
    });

    assert.equal(outcome.ok, true);
    if (!outcome.ok) return;
    assert.deepEqual(outcome.expectedCounts, {
      registryRules: 2,
      rfcActiveRules: 1,
      rfcAliases: 1,
    });
    const md = renderComposedMarkdown(
      resolved,
      [{
        record: {
          path: '.ai/core.md',
          bytes: 7,
          sha256: 'a'.repeat(64),
          kind: 'core',
        }, body: '# Core\n'
      }],
      outcome.entries,
      { sources: 1, ...outcome.expectedCounts, resolvedTotal: outcome.entries.length },
    );
    assert.match(md, /GLOB-1/);
    assert.match(md, /WS-1/);
    assert.match(md, /RFC-001-ACTIVE/);
    assert.match(md, /RFC-001-OLD-ALIAS -> RFC-001-ACTIVE/);
  });
});
