import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { DEFAULT_AI_CONTEXT_CONFIG, DEFAULT_GOVERNANCE_CONFIG } from '../config/defaults/governanceDefaults.ts';
import { mergeGovernanceConfig } from '../config/merge/mergeConfig.ts';
import { ContextBundleError, buildContextBundle, writeContextBundle } from '../context/tools/contextBundle.ts';
import type { ContextBundleSettings } from '../context/tools/contextBundle.ts';
import { analyzeContextDuplicates, formatContextDuplicateReport } from '../context/tools/contextDuplicates.ts';
import type { ContextDuplicatesSettings } from '../context/tools/contextDuplicates.ts';

const LINE = 'The shared contract requires every exported interface to carry a clear JSDoc description line.';
const NEAR_A = 'The release checklist requires every published package to carry a verified changelog note for consumers.';
const NEAR_B = 'The release checklist requires every published package to carry a short verified changelog note for consumers.';

function tempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function write(dir: string, rel: string, content: string): void {
  fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
  fs.writeFileSync(path.join(dir, rel), content);
}

function bundleDir(): string {
  const dir = tempDir('ctx-bundle-');
  write(dir, '.ai/core.md', '# Global Core\n\nAlways loaded.\n');
  write(dir, '.ai/modules/one.md', '---\ndescription: One\n---\n\nModule one body.\n');
  write(dir, '.ai/modules/nested/two.md', 'Module two body.\n');
  write(dir, 'skills/alpha/SKILL.md', '---\ndescription: Alpha\n---\n\nSkill alpha.\n');
  write(dir, 'skills/beta/SKILL.md', 'Skill beta.\n');
  write(dir, 'runbooks/ops.md', '# Ops\n\nRun steps.\n');
  write(dir, 'docs/guide.md', '# Guide\n\nLocal path /Users/alice/secret stays out of output.\n');
  return dir;
}

function bundleSettings(overrides: Partial<ContextBundleSettings> = {}): ContextBundleSettings {
  return {
    output: 'dist/portable-knowledge.md',
    header: '<!-- generated test bundle -->',
    title: 'Portable Bundle',
    sections: [
      { kind: 'file', path: '.ai/core.md', heading: '# Global Layer' },
      {
        kind: 'directory',
        path: '.ai/modules',
        heading: '## Modules',
        headingTemplate: '### Module: `{name}` ({path})',
      },
      {
        kind: 'skills',
        path: 'skills',
        heading: '## Skills',
        headingTemplate: '## Skill: `{name}`',
      },
      {
        kind: 'directory',
        path: 'runbooks',
        heading: '## Runbooks',
        headingTemplate: '## Runbook: `{file}`',
      },
      { kind: 'file', path: 'docs/guide.md' },
    ],
    ...overrides,
  };
}

function dupes(overrides: Partial<ContextDuplicatesSettings> = {}): ContextDuplicatesSettings {
  return {
    roots: ['.'],
    extensions: ['.md'],
    minWords: 12,
    jaccardThreshold: 0.85,
    ignorePairs: [],
    followSymlinks: false,
    ...overrides,
  };
}

describe('context bundle engine', () => {
  it('should build deterministic file/directory/skills bundles with sanitized paths and no writes', () => {
    const dir = bundleDir();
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
      for (const snippet of [
        '<!-- generated test bundle -->',
        '# Portable Bundle',
        '# Global Layer\n\n# Global Core',
        '### Module: `two` (.ai/modules/nested/two.md)',
        '## Skill: `alpha`\n\nSkill alpha.',
        '## Runbook: `ops.md`',
        'Local path ~/secret stays out of output.',
      ]) assert.ok(first.output.includes(snippet), `missing bundle snippet: ${snippet}`);
      assert.equal(first.output.includes('description: One'), false);
      assert.equal(first.output.includes('/Users/alice'), false);
      assert.ok(first.output.indexOf('Alpha') < first.output.indexOf('Skill beta'));
      assert.equal(fs.existsSync(path.join(dir, 'dist')), false, 'build must not write output');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('should write bundle files and honor dry-run without mutating disk', () => {
    const dir = bundleDir();
    try {
      const settings = bundleSettings({ output: 'dist/nested/portable.md' });
      const dry = writeContextBundle(dir, settings, { dryRun: true });
      assert.equal(dry.written, false);
      assert.equal(dry.outputPath, path.join(dir, 'dist', 'nested', 'portable.md'));
      assert.equal(fs.existsSync(dry.outputPath), false);
      const written = writeContextBundle(dir, settings);
      assert.equal(written.written, true);
      assert.equal(fs.readFileSync(written.outputPath, 'utf8'), written.output);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('should throw deterministic errors for missing sources, empty sections, and unsafe output', () => {
    const dir = bundleDir();
    try {
      assert.throws(
        () => buildContextBundle(dir, bundleSettings({ sections: [{ kind: 'file', path: 'missing.md' }] })),
        (err: unknown) => err instanceof ContextBundleError && err.code === 'source-missing' && err.path === 'missing.md',
      );
      assert.throws(
        () => buildContextBundle(dir, bundleSettings({ sections: [] })),
        (err: unknown) => err instanceof ContextBundleError && err.code === 'source-missing',
      );
      const syntheticToken = ['ghp', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ123456'].join('_');
      write(dir, 'docs/secret.md', `token ${syntheticToken} here\n`);
      assert.throws(
        () => buildContextBundle(dir, bundleSettings({ sections: [{ kind: 'file', path: 'docs/secret.md' }] })),
        (err: unknown) => err instanceof ContextBundleError && err.code === 'unsafe-output' && err.path === 'dist/portable-knowledge.md',
      );
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('should support non-recursive directories and preserve front matter when requested', () => {
    const dir = bundleDir();
    try {
      const result = buildContextBundle(
        dir,
        bundleSettings({
          sections: [
            {
              kind: 'directory',
              path: '.ai/modules',
              recursive: false,
              headingTemplate: '## {file}',
            },
            { kind: 'file', path: '.ai/modules/one.md', stripFrontMatter: false },
          ],
        }),
      );
      assert.deepEqual(result.entries.map((entry) => entry.path), ['.ai/modules/one.md', '.ai/modules/one.md']);
      assert.equal(result.output.includes('Module two body'), false);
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

describe('context duplicate-content gate', () => {
  it('should report exact and near pairs deterministically and support ignored file pairs', () => {
    const dir = tempDir('ctx-dupes-');
    try {
      write(dir, 'exact/a.md', `${LINE}\n`);
      write(dir, 'exact/b.md', `${LINE}\n`);
      write(dir, 'near/a.md', `${NEAR_A}\n`);
      write(dir, 'near/b.md', `${NEAR_B}\n`);
      const report = analyzeContextDuplicates(dir, dupes({ roots: ['exact', 'near'] }));
      assert.deepEqual(
        {
          ok: report.ok,
          scannedFiles: report.scannedFiles,
          exact: report.exact,
          near: report.near,
          ignored: report.ignored,
        },
        {
          ok: false,
          scannedFiles: 4,
          exact: 1,
          near: 1,
          ignored: 0,
        },
      );
      assert.deepEqual(report.pairs.map((pair) => `${pair.kind}:${pair.a.file}<->${pair.b.file}`), [
        'exact:exact/a.md<->exact/b.md',
        'near:near/a.md<->near/b.md',
      ]);
      const ignoredExact = analyzeContextDuplicates(dir, dupes({ roots: ['exact', 'near'], ignorePairs: [{ a: 'exact/a.md', b: 'exact/b.md' }] }));
      assert.deepEqual({
        ok: ignoredExact.ok,
        exact: ignoredExact.exact,
        near: ignoredExact.near,
        ignored: ignoredExact.ignored,
      }, {
        ok: false,
        exact: 0,
        near: 1,
        ignored: 1,
      });
      assert.equal(ignoredExact.pairs.some((pair) => pair.kind === 'exact' && pair.ignored), true);
      const clean = analyzeContextDuplicates(
        dir,
        dupes({ roots: ['exact', 'near'], ignorePairs: [{ a: 'exact/a.md', b: 'exact/b.md' }, { a: 'near/b.md', b: 'near/a.md' }] }),
      );
      assert.deepEqual({
        ok: clean.ok,
        exact: clean.exact,
        near: clean.near,
        ignored: clean.ignored,
      }, {
        ok: true,
        exact: 0,
        near: 0,
        ignored: 2,
      });
      assert.equal(formatContextDuplicateReport(clean), 'duplicates: files=4 items=4 exact=0 near(>=0.85)=0 ignored=2');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('should ignore front matter, code fences, headings, and lines below minWords', () => {
    const dir = tempDir('ctx-dupes-');
    try {
      write(
        dir,
        'docs/filtered.md',
        [
          '---',
          'description: A front matter line with plenty of words repeated across the file for testing.',
          '---',
          '# A heading line with plenty of words repeated across the file for testing.',
          '```',
          LINE,
          '```',
          'Too short.',
          `- ${LINE}`,
          '',
        ].join('\n'),
      );
      write(dir, 'docs/other.md', `${LINE}\n`);
      const report = analyzeContextDuplicates(dir, dupes({ roots: ['docs'] }));
      assert.deepEqual({
        scannedFiles: report.scannedFiles,
        items: report.items,
        exact: report.exact,
        ok: report.ok,
      }, {
        scannedFiles: 2,
        items: 2,
        exact: 1,
        ok: false,
      });
      assert.equal(analyzeContextDuplicates(dir, dupes({ roots: ['docs'], minWords: 2 })).items > report.items, true);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('should honor symlink policy and avoid cycles when following symlinks', () => {
    const dir = tempDir('ctx-dupes-');
    try {
      write(dir, 'docs/one.md', `${LINE}\n`);
      write(dir, 'docs/two.md', `${LINE}\n`);
      fs.symlinkSync(path.join(dir, 'docs', 'one.md'), path.join(dir, 'docs', 'alias.md'));
      fs.symlinkSync(path.join(dir, 'docs'), path.join(dir, 'docs', 'loop'));
      const skipped = analyzeContextDuplicates(dir, dupes({ roots: ['docs'] }));
      assert.deepEqual({ scannedFiles: skipped.scannedFiles, exact: skipped.exact }, { scannedFiles: 2, exact: 1 });
      const followed = analyzeContextDuplicates(dir, dupes({ roots: ['docs'], followSymlinks: true }));
      assert.deepEqual({ scannedFiles: followed.scannedFiles, exact: followed.exact }, { scannedFiles: 3, exact: 3 });
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('should format verbose pair details and validate thresholds', () => {
    const dir = tempDir('ctx-dupes-');
    try {
      write(dir, 'a.md', `${LINE}\n`);
      write(dir, 'b.md', `${LINE}\n`);
      const report = analyzeContextDuplicates(dir, dupes());
      const text = formatContextDuplicateReport(report, { verbose: true });
      assert.match(text, /duplicates: files=2 items=2 exact=1 near\(>=0\.85\)=0 ignored=0/);
      assert.match(text, /EXACT similarity=1 a\.md:1 <-> b\.md:1/);
      assert.throws(() => analyzeContextDuplicates(dir, dupes({ minWords: 0 })), /minWords/);
      assert.throws(() => analyzeContextDuplicates(dir, dupes({ jaccardThreshold: 1.5 })), /jaccardThreshold/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('should merge aiContext.duplicates defaults and replace root arrays on override', () => {
    assert.equal(DEFAULT_AI_CONTEXT_CONFIG.duplicates, null);
    const merged = mergeGovernanceConfig(DEFAULT_GOVERNANCE_CONFIG, { aiContext: { duplicates: { roots: ['.ai', 'docs'] } } });
    assert.deepEqual(merged.aiContext.duplicates, {
      roots: ['.ai', 'docs'],
      extensions: ['.md'],
      minWords: 12,
      jaccardThreshold: 0.85,
      ignorePairs: [],
      followSymlinks: false,
    });
    const custom = mergeGovernanceConfig(DEFAULT_GOVERNANCE_CONFIG, {
      aiContext: {
        duplicates: {
          roots: ['docs'],
          extensions: ['.md', '.txt'],
          minWords: 6,
          jaccardThreshold: 0.7,
          ignorePairs: [{ a: 'a.md', b: 'b.md' }],
          followSymlinks: true,
        },
      },
    });
    assert.deepEqual(custom.aiContext.duplicates?.ignorePairs, [{ a: 'a.md', b: 'b.md' }]);
    const replaced = mergeGovernanceConfig(custom, { aiContext: { duplicates: { roots: ['only'] } } });
    assert.deepEqual(replaced.aiContext.duplicates, {
      roots: ['only'],
      extensions: ['.md', '.txt'],
      minWords: 6,
      jaccardThreshold: 0.7,
      ignorePairs: [{ a: 'a.md', b: 'b.md' }],
      followSymlinks: true,
    });
  });
});
