import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { DEFAULT_AI_CONTEXT_CONFIG, DEFAULT_GOVERNANCE_CONFIG } from '../config/defaults/governanceDefaults.ts';
import { mergeGovernanceConfig } from '../config/merge/mergeConfig.ts';
import { evaluateContextCoverage, formatContextCoverageReport } from '../context/tools/contextCoverage.ts';
import type { ContextCoverageSettings } from '../context/tools/contextCoverage.ts';

function tempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function write(dir: string, rel: string, content: string, mode?: number): void {
  fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
  fs.writeFileSync(path.join(dir, rel), content, mode === undefined ? undefined : { mode });
}

function coverageRepo(): string {
  const dir = tempDir('ctx-coverage-');
  write(dir, 'docs/rules.md', 'Shared Rule Alpha is present in current docs. Mapped Target Beta also appears.\n');
  write(dir, '.ai/core.md', '# Core\n\nShared Rule Alpha\n');
  write(dir, '.ai/modules/catalog.md', '# Catalog\n');
  write(dir, 'archive/a.md', '- **Shared Rule Alpha** detail MUST\n  - Mapped Lead Title appears here in archive\n  - **OnlyOne**\n');
  write(dir, 'provenance/equiv.json', JSON.stringify({ 'mapped lead title appears here in': 'Mapped Target Beta' }));
  write(dir, 'runbooks/TASKS.md', '# Tasks\n\n## Task Section One\nbody\n');
  write(dir, 'provenance/headings.txt', '## Task Section One\n');
  write(dir, 'external/note.md', 'External Note content\n');
  write(dir, 'provenance/prompt-corrections.md', '| covered → `docs/rules.md#Mapped Target Beta` |\n| added → `external/note.md#External Note` |\n');
  return dir;
}

function coverageSettings(overrides: Partial<ContextCoverageSettings> = {}): ContextCoverageSettings {
  return {
    sourceDirs: ['docs'],
    sourceExtensions: ['.md'],
    archives: [{
      name: 'archive',
      file: 'archive/a.md',
      coreFile: '.ai/core.md',
      catalogFile: '.ai/modules/catalog.md',
    }],
    equivalencePath: 'provenance/equiv.json',
    tasks: { file: 'runbooks/TASKS.md', headingsFile: 'provenance/headings.txt' },
    provenance: {
      file: 'provenance/prompt-corrections.md',
      externalPrefixes: ['external/'],
      externalRoot: '.',
    },
    ...overrides,
  };
}

describe('context archive coverage engine', () => {
  it('should verify archives, equivalence mapping, core indexing, tasks headings, and provenance rows', () => {
    const dir = coverageRepo();
    try {
      const report = evaluateContextCoverage(dir, coverageSettings());
      assert.deepEqual(report, {
        ok: true,
        checked: 5,
        missing: 0,
        problems: [],
      });
      assert.equal(formatContextCoverageReport(report), 'coverage: 5 items checked, missing=0');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('should report missing archive/structure problems deterministically', () => {
    const dir = coverageRepo();
    try {
      write(dir, 'archive/uncovered.md', '- **Uncovered Lead** MUST detail\n  - Mapped Lead Title appears here in archive\n');
      write(dir, 'provenance/headings.txt', '## Missing Heading\n');
      write(dir, 'provenance/prompt-corrections.md', '| covered → `docs/nope.md#X` |\n| added → `external/nope.md#Y` |\n| covered → `docs/rules.md#Missing Fragment` |\n');
      const report = evaluateContextCoverage(
        dir,
        coverageSettings({
          archives: [{
            name: 'uncovered',
            file: 'archive/uncovered.md',
            coreFile: '.ai/core.md',
          }, { name: 'absent', file: 'archive/absent.md' }],
          equivalencePath: 'provenance/missing.json',
        }),
      );
      assert.equal(report.ok, false);
      assert.ok(report.problems.includes('MISSING archive file archive/absent.md'));
      assert.ok(report.problems.includes('MISSING equivalence map provenance/missing.json'));
      assert.ok(report.problems.some((line) => line.startsWith('MISSING [uncovered:1] Uncovered Lead')));
      assert.ok(report.problems.some((line) => line.startsWith('NOT INDEXED IN CORE (MUST) [uncovered:1]')));
      assert.ok(report.problems.some((line) => line.startsWith('MISSING TASKS heading ## Missing Heading')));
      assert.ok(report.problems.some((line) => line.startsWith('MISSING provenance target docs/nope.md#X')));
      assert.ok(report.problems.some((line) => line.startsWith('MISSING provenance fragment docs/rules.md#Missing Fragment')));
      assert.equal(report.missing, report.problems.length);
      const formatted = formatContextCoverageReport(report);
      assert.match(formatted, /coverage: \d+ items checked, missing=\d+\n?$/);
      assert.ok(formatted.endsWith(`missing=${report.missing}`));
      write(dir, 'provenance/bad.json', 'not json');
      const badMap = evaluateContextCoverage(dir, coverageSettings({ equivalencePath: 'provenance/bad.json' }));
      assert.ok(badMap.problems.includes('INVALID equivalence map provenance/bad.json'));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('should merge aiContext.coverage defaults and replace arrays on override', () => {
    assert.equal(DEFAULT_AI_CONTEXT_CONFIG.coverage, null);
    const merged = mergeGovernanceConfig(DEFAULT_GOVERNANCE_CONFIG, {
      aiContext: { coverage: { sourceDirs: ['docs'], archives: [{ name: 'a', file: 'archive/a.md' }] } },
    });
    assert.deepEqual(merged.aiContext.coverage, {
      sourceDirs: ['docs'],
      sourceExtensions: ['.md'],
      archives: [{ name: 'a', file: 'archive/a.md' }],
    });
    const custom = mergeGovernanceConfig(DEFAULT_GOVERNANCE_CONFIG, {
      aiContext: {
        coverage: {
          sourceDirs: ['src'],
          sourceExtensions: ['.md', '.txt'],
          archives: [{ name: 'b', file: 'b.md', coreFile: 'core.md' }],
          equivalencePath: 'eq.json',
          tasks: { file: 'tasks.md', headingsFile: 'headings.txt' },
          provenance: { file: 'prov.md', externalPrefixes: ['ext/'], externalRoot: '..' },
        },
      },
    });
    assert.deepEqual(custom.aiContext.coverage?.provenance, {
      file: 'prov.md',
      externalPrefixes: ['ext/'],
      externalRoot: '..',
    });
    const replaced = mergeGovernanceConfig(custom, {
      aiContext: { coverage: { sourceDirs: ['only'], archives: [] } },
    });
    assert.deepEqual(replaced.aiContext.coverage?.sourceDirs, ['only']);
    assert.deepEqual(replaced.aiContext.coverage?.archives, []);
    assert.deepEqual(replaced.aiContext.coverage?.tasks, { file: 'tasks.md', headingsFile: 'headings.txt' });
  });
});
