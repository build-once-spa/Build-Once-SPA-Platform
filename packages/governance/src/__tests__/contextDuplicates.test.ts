import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { DEFAULT_AI_CONTEXT_CONFIG, DEFAULT_GOVERNANCE_CONFIG } from '../config/defaults.ts';
import { mergeGovernanceConfig } from '../config/presets.ts';
import { analyzeContextDuplicates, formatContextDuplicateReport } from '../context/contextDuplicates.ts';
import type { ContextDuplicatesSettings } from '../context/contextDuplicates.ts';

const LINE = 'The shared contract requires every exported interface to carry a clear JSDoc description line.';
const NEAR_A = 'The release checklist requires every published package to carry a verified changelog note for consumers.';
const NEAR_B = 'The release checklist requires every published package to carry a short verified changelog note for consumers.';

function makeDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'ctx-dupes-'));
}

function write(dir: string, rel: string, content: string): void {
  fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
  fs.writeFileSync(path.join(dir, rel), content);
}

function settings(overrides: Partial<ContextDuplicatesSettings> = {}): ContextDuplicatesSettings {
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

describe('context duplicate-content gate', () => {
  it('should report exact and near pairs deterministically and support ignored file pairs', () => {
    const dir = makeDir();
    try {
      write(dir, 'exact/a.md', `${LINE}\n`);
      write(dir, 'exact/b.md', `${LINE}\n`);
      write(dir, 'near/a.md', `${NEAR_A}\n`);
      write(dir, 'near/b.md', `${NEAR_B}\n`);

      const report = analyzeContextDuplicates(dir, settings({ roots: ['exact', 'near'] }));
      assert.equal(report.ok, false);
      assert.equal(report.scannedFiles, 4);
      assert.equal(report.exact, 1);
      assert.equal(report.near, 1);
      assert.equal(report.ignored, 0);
      assert.deepEqual(report.pairs.map((pair) => `${pair.kind}:${pair.a.file}<->${pair.b.file}`), [
        'exact:exact/a.md<->exact/b.md',
        'near:near/a.md<->near/b.md',
      ]);

      const ignoredExact = analyzeContextDuplicates(
        dir,
        settings({ roots: ['exact', 'near'], ignorePairs: [{ a: 'exact/a.md', b: 'exact/b.md' }] }),
      );
      assert.equal(ignoredExact.ok, false);
      assert.equal(ignoredExact.exact, 0);
      assert.equal(ignoredExact.near, 1);
      assert.equal(ignoredExact.ignored, 1);
      assert.equal(ignoredExact.pairs.some((pair) => pair.kind === 'exact' && pair.ignored), true);

      const clean = analyzeContextDuplicates(
        dir,
        settings({
          roots: ['exact', 'near'],
          ignorePairs: [
            { a: 'exact/a.md', b: 'exact/b.md' },
            { a: 'near/b.md', b: 'near/a.md' },
          ],
        }),
      );
      assert.equal(clean.ok, true);
      assert.equal(clean.exact, 0);
      assert.equal(clean.near, 0);
      assert.equal(clean.ignored, 2);
      assert.equal(formatContextDuplicateReport(clean), 'duplicates: files=4 items=4 exact=0 near(>=0.85)=0 ignored=2');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('should ignore front matter, code fences, headings, and lines below minWords', () => {
    const dir = makeDir();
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
          'The shared contract requires every exported interface to carry a clear JSDoc description line.',
          '```',
          'Too short.',
          '- The shared contract requires every exported interface to carry a clear JSDoc description line.',
          '',
        ].join('\n'),
      );
      write(dir, 'docs/other.md', `${LINE}\n`);

      const report = analyzeContextDuplicates(dir, settings({ roots: ['docs'] }));
      assert.equal(report.scannedFiles, 2);
      assert.equal(report.items, 2);
      assert.equal(report.exact, 1);
      assert.equal(report.ok, false);
      const lineNumbered = analyzeContextDuplicates(dir, settings({ roots: ['docs'], minWords: 2 }));
      assert.equal(lineNumbered.items > report.items, true, 'lower minWords includes shorter lines');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('should honor symlink policy and avoid cycles when following symlinks', () => {
    const dir = makeDir();
    try {
      write(dir, 'docs/one.md', `${LINE}\n`);
      write(dir, 'docs/two.md', `${LINE}\n`);
      fs.symlinkSync(path.join(dir, 'docs', 'one.md'), path.join(dir, 'docs', 'alias.md'));
      fs.symlinkSync(path.join(dir, 'docs'), path.join(dir, 'docs', 'loop'));

      const skipped = analyzeContextDuplicates(dir, settings({ roots: ['docs'] }));
      assert.equal(skipped.scannedFiles, 2);
      assert.equal(skipped.exact, 1);

      const followed = analyzeContextDuplicates(dir, settings({ roots: ['docs'], followSymlinks: true }));
      assert.equal(followed.scannedFiles, 3);
      assert.equal(followed.exact, 3);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('should format verbose pair details and validate thresholds', () => {
    const dir = makeDir();
    try {
      write(dir, 'a.md', `${LINE}\n`);
      write(dir, 'b.md', `${LINE}\n`);
      const report = analyzeContextDuplicates(dir, settings());
      const text = formatContextDuplicateReport(report, { verbose: true });
      assert.match(text, /duplicates: files=2 items=2 exact=1 near\(>=0\.85\)=0 ignored=0/);
      assert.match(text, /EXACT similarity=1 a\.md:1 <-> b\.md:1/);
      assert.throws(() => analyzeContextDuplicates(dir, settings({ minWords: 0 })), /minWords/);
      assert.throws(() => analyzeContextDuplicates(dir, settings({ jaccardThreshold: 1.5 })), /jaccardThreshold/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('should merge aiContext.duplicates defaults and replace root arrays on override', () => {
    assert.equal(DEFAULT_AI_CONTEXT_CONFIG.duplicates, null);
    const merged = mergeGovernanceConfig(DEFAULT_GOVERNANCE_CONFIG, {
      aiContext: { duplicates: { roots: ['.ai', 'docs'] } },
    });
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
