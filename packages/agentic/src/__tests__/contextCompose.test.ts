import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  composeContext,
  dispatchAgenticCli,
  parseVerbatimBlocks,
  resolveAgenticBaseContextDir,
  resolveAgenticBaseRulesRegistryPath,
} from '../index.ts';

describe('build-once-agentic context compose CLI & lossless contract', () => {
  it('composes base + workspace sources verbatim, resolves global+workspace+RFC rules in-process, and defaults output outside Git repo', async () => {
    const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'agentic-compose-e2e-'));
    const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agentic-compose-out-'));
    try {
      fs.mkdirSync(path.join(repo, '.git'), { recursive: true });
      fs.mkdirSync(path.join(repo, '.ai', 'modules'), { recursive: true });
      fs.mkdirSync(path.join(repo, 'docs'), { recursive: true });
      fs.writeFileSync(path.join(repo, '.ai', 'core.md'), '# Workspace Core\nKeep checks strict.\n', 'utf8');
      fs.writeFileSync(path.join(repo, '.ai', 'modules', 'ws-rules.md'), '---\ndescription: WS rules\n---\n<!-- rule:WS-LOCAL-ANCHOR -->\nAlways run unit tests.\n', 'utf8');
      fs.writeFileSync(path.join(repo, '.ai', 'modules', 'environment.md'), '---\ndescription: Env\n---\n- Node >= 22 (verifiedAt: 2026-12-28)\n', 'utf8');
      fs.writeFileSync(path.join(repo, '.ai', 'rules.json'), JSON.stringify({
        schemaVersion: '1.0',
        rules: [
          {
            id: 'WS-RULE-01',
            scope: 'workspace',
            tier: 'MUST',
            title: 'Workspace unit tests',
            cues: ['PRE-VERIFY'],
            module: 'ws-rules',
            anchor: 'WS-LOCAL-ANCHOR',
          },
        ],
      }), 'utf8');
      fs.writeFileSync(path.join(repo, 'docs', 'extra.md'), '# Extra Doc\nEmbedded via bundle section.\n', 'utf8');
      fs.writeFileSync(path.join(repo, 'build-once-spa.config.json'), JSON.stringify({
        aiContext: {
          extends: [resolveAgenticBaseContextDir()],
          rules: {
            extends: [resolveAgenticBaseRulesRegistryPath()],
            registryPath: '.ai/rules.json',
            scope: 'workspace',
          },
          compose: { defaultOutDir: outDir, sections: [{ kind: 'file', path: 'docs/extra.md' }] },
        },
      }), 'utf8');

      const res = await dispatchAgenticCli(['context', 'compose', '--root', repo, '--json'], {
        cwd: repo,
        serviceOverrides: {
          contextManifestLoader: async () => ({
            source: 'mock-manifest',
            sourceMode: 'local',
            manifest: {
              schemaVersion: '1.0',
              version: 'v2.49',
              name: 'mock-rfcs',
              defaultThresholds: { failUnder: 85, warnUnder: 95, failOnMust: true },
              rules: [
                {
                  id: 'RFC-001-TS-NO-ANY',
                  rfc: 'RFC-001',
                  section: '§5.1',
                  title: 'No explicit any',
                  docUrl: 'https://example.com/rfc-001',
                  tier: 'MUST',
                  weight: 10,
                  appliesTo: ['**/*.ts'],
                  rubric: 'Zero any.',
                  why: 'Type safety.',
                  fixSuggestion: 'Use unknown.',
                  engine: 'ast',
                  lifecycle: 'active',
                },
                {
                  id: 'RFC-001-OLD',
                  rfc: 'RFC-001',
                  section: '§5.1',
                  title: 'Deprecated rule',
                  docUrl: 'https://example.com/rfc-001',
                  tier: 'SHOULD',
                  weight: 5,
                  appliesTo: ['**/*.ts'],
                  rubric: 'Legacy.',
                  why: 'Replaced.',
                  fixSuggestion: 'Use new.',
                  engine: 'pattern',
                  lifecycle: 'deprecated',
                  deprecation: {
                    since: 'v2.40',
                    owner: 'platform',
                    supersededBy: 'RFC-001-TS-NO-ANY',
                    reason: 'Replaced.',
                  },
                },
              ],
              ruleAliases: [
                {
                  id: 'RFC-001-NO-ANY-ALIAS',
                  canonicalId: 'RFC-001-TS-NO-ANY',
                  since: 'v2.40',
                  retiredIn: 'v2.45',
                  reason: 'Renamed.',
                  owner: 'platform',
                },
              ],
            },
          }),
        },
      });

      assert.equal(res.ok, true, res.body.message);
      assert.equal(res.statusCode, 200);
      const data = res.body.data as {
        outputPath: string;
        manifestPath: string;
        written: boolean;
        manifest: {
          counts: { sources: number; registryRules: number; rfcActiveRules: number; rfcAliases: number; resolvedTotal: number };
          gateEvidence: { selfCheckPassed: boolean; privacyScanPassed: boolean };
        };
      };
      assert.equal(data.written, true);
      assert.equal(data.outputPath.startsWith(repo), false, 'default output must live outside Git repo');
      assert.equal(data.outputPath.startsWith(outDir), true);
      assert.equal(fs.existsSync(data.outputPath), true);
      assert.equal(fs.existsSync(data.manifestPath), true);
      assert.equal(data.manifest.counts.registryRules, 114); // 113 global base rules + 1 workspace rule
      assert.equal(data.manifest.counts.rfcActiveRules, 1);
      assert.equal(data.manifest.counts.rfcAliases, 1);
      assert.equal(data.manifest.counts.resolvedTotal, 116);
      assert.equal(data.manifest.gateEvidence.selfCheckPassed, true);
      assert.equal(data.manifest.gateEvidence.privacyScanPassed, true);

      const md = fs.readFileSync(data.outputPath, 'utf8');
      const blocks = parseVerbatimBlocks(md);
      assert.equal(blocks.has('.ai/core.md'), true);
      assert.equal(blocks.has('docs/extra.md'), true);
      assert.equal(md.includes('RFC-004-PROGRESS-OBSERVABILITY-AND-PEDAGOGY'), true);
      assert.equal(md.includes('WS-RULE-01'), true);
      assert.equal(md.includes('RFC-001-NO-ANY-ALIAS -> RFC-001-TS-NO-ANY'), true);
    } finally {
      fs.rmSync(repo, { recursive: true, force: true });
      fs.rmSync(outDir, { recursive: true, force: true });
    }
  });

  it('fails closed without partial writes when a source is missing, a secret is present, or config is invalid', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agentic-compose-fail-'));
    const outPath = path.join(dir, 'dist', 'should-not-exist.md');
    try {
      const missingRes = await composeContext({ rootDir: dir, out: outPath });
      assert.equal(missingRes.ok, false);
      assert.equal(missingRes.exitCode, 1);
      assert.equal(fs.existsSync(outPath), false);

      fs.mkdirSync(path.join(dir, '.ai'), { recursive: true });
      const fakeSecret = ['ghp', '_1234567890abcdefghijklmnop'].join('');
      fs.writeFileSync(path.join(dir, '.ai', 'core.md'), `token=${fakeSecret}\n`, 'utf8');
      const secretRes = await composeContext({
        rootDir: dir,
        out: outPath,
        composeOverride: { resolveRegistryRules: false, resolveRfcManifest: false },
      });
      assert.equal(secretRes.ok, false);
      assert.equal(secretRes.exitCode, 1);
      assert.equal(secretRes.errorCode, 'unsafe-output');
      assert.equal(fs.existsSync(outPath), false);

      const badCfgRes = await dispatchAgenticCli([
        'context',
        'compose',
        '--root',
        dir,
        '--out',
        '',
      ], { cwd: dir });
      assert.equal(badCfgRes.ok, false);
      assert.equal(badCfgRes.exitCode, 2);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
