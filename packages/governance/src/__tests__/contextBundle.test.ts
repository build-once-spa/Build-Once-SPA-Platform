import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { DEFAULT_AI_CONTEXT_CONFIG } from '../config/defaults.ts';
import { mergeGovernanceConfig } from '../config/presets.ts';
import { DEFAULT_GOVERNANCE_CONFIG } from '../config/defaults.ts';
import { ContextBundleError, buildContextBundle, writeContextBundle } from '../context/contextBundle.ts';
import type { ContextBundleSettings } from '../context/contextBundle.ts';

function tempRepo(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ctx-bundle-'));
  fs.mkdirSync(path.join(dir, '.ai', 'modules', 'nested'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'skills', 'alpha'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'skills', 'beta'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'runbooks'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'docs'), { recursive: true });

  fs.writeFileSync(path.join(dir, '.ai', 'core.md'), '# Global Core\n\nAlways loaded.\n');
  fs.writeFileSync(path.join(dir, '.ai', 'modules', 'one.md'), '---\ndescription: One\n---\n\nModule one body.\n');
  fs.writeFileSync(path.join(dir, '.ai', 'modules', 'nested', 'two.md'), 'Module two body.\n');
  fs.writeFileSync(path.join(dir, 'skills', 'alpha', 'SKILL.md'), '---\ndescription: Alpha\n---\n\nSkill alpha.\n');
  fs.writeFileSync(path.join(dir, 'skills', 'beta', 'SKILL.md'), 'Skill beta.\n');
  fs.writeFileSync(path.join(dir, 'runbooks', 'ops.md'), '# Ops\n\nRun steps.\n');
  fs.writeFileSync(path.join(dir, 'docs', 'guide.md'), '# Guide\n\nLocal path /Users/alice/secret stays out of output.\n');
  return dir;
}

function bundleSettings(overrides: Partial<ContextBundleSettings> = {}): ContextBundleSettings {
  return {
    output: 'dist/portable-knowledge.md',
    header: '<!-- generated test bundle -->',
    title: 'Portable Bundle',
    sections: [
      { kind: 'file', path: '.ai/core.md', heading: '# Global Layer' },
      { kind: 'directory', path: '.ai/modules', heading: '## Modules', headingTemplate: '### Module: `{name}` ({path})' },
      { kind: 'skills', path: 'skills', heading: '## Skills', headingTemplate: '## Skill: `{name}`' },
      { kind: 'directory', path: 'runbooks', heading: '## Runbooks', headingTemplate: '## Runbook: `{file}`' },
      { kind: 'file', path: 'docs/guide.md' },
    ],
    ...overrides,
  };
}

describe('context bundle engine', () => {
  it('should build deterministic file/directory/skills bundles with sanitized paths and no writes', () => {
    const dir = tempRepo();
    try {
      const settings = bundleSettings();
      const first = buildContextBundle(dir, settings);
      const second = buildContextBundle(dir, settings);
      assert.equal(first.output, second.output);
      assert.equal(first.bytes, Buffer.byteLength(first.output, 'utf8'));
      assert.equal(first.sections, 5);
      assert.deepEqual(
        first.entries.map((entry) => entry.path),
        [
          '.ai/core.md',
          '.ai/modules/nested/two.md',
          '.ai/modules/one.md',
          'skills/alpha/SKILL.md',
          'skills/beta/SKILL.md',
          'runbooks/ops.md',
          'docs/guide.md',
        ],
      );
      assert.match(first.output, /^<!-- generated test bundle -->/);
      assert.match(first.output, /# Portable Bundle/);
      assert.match(first.output, /# Global Layer\n\n# Global Core/);
      assert.match(first.output, /### Module: `two` \(\.ai\/modules\/nested\/two\.md\)/);
      assert.doesNotMatch(first.output, /description: One/);
      assert.match(first.output, /## Skill: `alpha`\n\nSkill alpha\./);
      assert.match(first.output, /## Runbook: `ops.md`/);
      assert.match(first.output, /Local path ~\/secret stays out of output\./);
      assert.doesNotMatch(first.output, /\/Users\/alice/);
      assert.ok(first.output.indexOf('Alpha') < first.output.indexOf('Skill beta'));
      assert.equal(fs.existsSync(path.join(dir, 'dist')), false, 'build must not write output');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('should write bundle files and honor dry-run without mutating disk', () => {
    const dir = tempRepo();
    try {
      const settings = bundleSettings({ output: 'dist/nested/portable.md' });
      const dry = writeContextBundle(dir, settings, { dryRun: true });
      assert.equal(dry.written, false);
      assert.equal(dry.outputPath, path.join(dir, 'dist', 'nested', 'portable.md'));
      assert.equal(fs.existsSync(dry.outputPath), false);

      const written = writeContextBundle(dir, settings);
      assert.equal(written.written, true);
      assert.equal(fs.existsSync(written.outputPath), true);
      assert.equal(fs.readFileSync(written.outputPath, 'utf8'), written.output);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('should throw deterministic errors for missing sources, empty sections, and unsafe output', () => {
    const dir = tempRepo();
    try {
      assert.throws(
        () => buildContextBundle(dir, bundleSettings({ sections: [{ kind: 'file', path: 'missing.md' }] })),
        (err: unknown) => err instanceof ContextBundleError && err.code === 'source-missing' && err.path === 'missing.md',
      );
      assert.throws(
        () => buildContextBundle(dir, bundleSettings({ sections: [] })),
        (err: unknown) => err instanceof ContextBundleError && err.code === 'source-missing',
      );

      fs.writeFileSync(path.join(dir, 'docs', 'secret.md'), 'token ghp_ABCDEFGHIJKLMNOPQRSTUVWXYZ123456 here\n');
      assert.throws(
        () => buildContextBundle(dir, bundleSettings({ sections: [{ kind: 'file', path: 'docs/secret.md' }] })),
        (err: unknown) => err instanceof ContextBundleError && err.code === 'unsafe-output' && err.path === 'dist/portable-knowledge.md',
      );
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('should support non-recursive directories and preserve front matter when requested', () => {
    const dir = tempRepo();
    try {
      const settings = bundleSettings({
        sections: [
          { kind: 'directory', path: '.ai/modules', recursive: false, headingTemplate: '## {file}' },
          { kind: 'file', path: '.ai/modules/one.md', stripFrontMatter: false },
        ],
      });
      const result = buildContextBundle(dir, settings);
      assert.deepEqual(result.entries.map((entry) => entry.path), ['.ai/modules/one.md', '.ai/modules/one.md']);
      assert.doesNotMatch(result.output, /Module two body/);
      assert.match(result.output, /---\ndescription: One\n---/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('should merge aiContext.bundle defaults and replace sections on override', () => {
    assert.equal(DEFAULT_AI_CONTEXT_CONFIG.bundle, null);
    const merged = mergeGovernanceConfig(DEFAULT_GOVERNANCE_CONFIG, {
      aiContext: { bundle: { sections: [{ kind: 'file', path: '.ai/core.md' }] } },
    });
    assert.deepEqual(merged.aiContext.bundle, {
      output: 'dist/portable-knowledge.md',
      header: '<!-- generated by build-once-agentic context bundle — do not hand-edit -->',
      title: 'Portable AI Context Bundle',
      sections: [{ kind: 'file', path: '.ai/core.md' }],
    });
    const replaced = mergeGovernanceConfig(merged, { aiContext: { bundle: { sections: [] } } });
    assert.deepEqual(replaced.aiContext.bundle?.sections, []);
    assert.equal(replaced.aiContext.bundle?.output, 'dist/portable-knowledge.md');
  });
});
