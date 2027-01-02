import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { dispatchAgenticCli } from '../index.ts';

const DUP = 'The shared contract requires every exported interface to carry a clear JSDoc description line.';

function write(dir: string, rel: string, content: string): void {
  fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
  fs.writeFileSync(path.join(dir, rel), content);
}

function writeConfig(dir: string, config: unknown): void {
  write(dir, 'build-once-spa.config.json', JSON.stringify(config));
}

function makeRepo(config?: unknown): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agentic-tools-cli-'));
  write(dir, 'docs/a.md', '# A\n\nAlpha body.\n');
  write(dir, 'docs/b.md', `${DUP}\n`);
  write(dir, 'docs/c.md', `${DUP}\n`);
  writeConfig(
    dir,
    config ?? {
      aiContext: {
        bundle: {
          output: 'dist/cli-bundle.md',
          header: '<!-- cli bundle -->',
          title: 'CLI Bundle',
          sections: [
            { kind: 'file', path: 'docs/a.md', heading: '# A Section' },
            {
              kind: 'directory',
              path: 'docs',
              heading: '## Docs',
              headingTemplate: '### Doc: `{name}`',
            },
          ],
        },
        duplicates: { roots: ['docs'] },
      },
    },
  );
  return dir;
}

describe('agentic context bundle CLI', () => {
  it('should dry-run, write, and emit JSON summaries for configured bundles', async () => {
    const dir = makeRepo();
    try {
      const dry = await dispatchAgenticCli(['context', 'bundle', '--dry-run'], { cwd: dir });
      assert.equal(dry.ok, true);
      assert.match(dry.rawText ?? '', /^\[dry-run\] bundle: .*cli-bundle\.md \(\d+ bytes, \d+ entries, 2 sections\)$/);
      assert.equal(fs.existsSync(path.join(dir, 'dist', 'cli-bundle.md')), false);
      const dryData = dry.body.data as { written: boolean; bytes: number; entries: unknown[] };
      assert.deepEqual({
        written: dryData.written,
        entries: dryData.entries.length,
        positive: dryData.bytes > 0,
      }, {
        written: false,
        entries: 4,
        positive: true,
      });
      const written = await dispatchAgenticCli(['context', 'bundle'], { cwd: dir });
      assert.equal(written.ok, true);
      assert.match(written.rawText ?? '', /^bundle: .*cli-bundle\.md/);
      const content = fs.readFileSync(path.join(dir, 'dist', 'cli-bundle.md'), 'utf8');
      for (const snippet of [
        '<!-- cli bundle -->',
        '# CLI Bundle',
        '# A Section',
        'Alpha body.',
        '### Doc: `b`',
      ]) {
        assert.ok(content.includes(snippet), `missing bundle output: ${snippet}`);
      }
      const json = await dispatchAgenticCli(['context', 'bundle', '--json'], { cwd: dir });
      assert.equal(json.ok, true);
      assert.equal(json.rawText, undefined);
      const data = json.body.data as { written: boolean; outputPath: string };
      assert.deepEqual({ written: data.written, outputPath: data.outputPath }, { written: true, outputPath: path.join(dir, 'dist', 'cli-bundle.md') });
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('should return exit 1 for missing bundle sources and exit 2 for missing or empty bundle config', async () => {
    const cases = [
      {
        config: { aiContext: { bundle: { sections: [{ kind: 'file', path: 'missing.md' }] } } },
        code: 1,
        message: /Bundle source file not found/,
        data: { code: 'source-missing', path: 'missing.md' },
      },
      {
        config: { aiContext: { budgets: { alwaysLoadedBytes: 8000 } } },
        code: 2,
        message: /not configured/,
      },
      {
        config: { aiContext: { bundle: { sections: [] } } },
        code: 2,
        message: /at least one section/,
      },
    ];
    for (const testCase of cases) {
      const dir = makeRepo(testCase.config);
      try {
        const result = await dispatchAgenticCli(['context', 'bundle'], { cwd: dir });
        assert.equal(result.ok, false);
        assert.equal(result.exitCode, testCase.code);
        assert.match(result.body.message, testCase.message);
        if (testCase.data !== undefined) assert.deepEqual(result.body.data, testCase.data);
      } finally {
        fs.rmSync(dir, { recursive: true, force: true });
      }
    }
  });
});

describe('agentic context check-duplicates CLI', () => {
  it('should report duplicates, support verbose output, clear via ignorePairs, and emit JSON', async () => {
    const dir = makeRepo();
    try {
      const failed = await dispatchAgenticCli(['context', 'check-duplicates'], { cwd: dir });
      assert.equal(failed.ok, false);
      assert.equal(failed.exitCode, 1);
      assert.match(failed.rawText ?? '', /duplicates: files=3 items=2 exact=1 near\(>=0\.85\)=0 ignored=0/);
      assert.deepEqual(
        { ok: (failed.body.data as { ok: boolean }).ok, exact: (failed.body.data as { exact: number }).exact },
        { ok: false, exact: 1 },
      );
      const verbose = await dispatchAgenticCli(['context', 'check-duplicates', '--verbose'], { cwd: dir });
      assert.equal(verbose.ok, false);
      assert.match(verbose.rawText ?? '', /EXACT similarity=1 docs\/b\.md:1 <-> docs\/c\.md:1/);
      writeConfig(dir, { aiContext: { duplicates: { roots: ['docs'], ignorePairs: [{ a: 'docs/b.md', b: 'docs/c.md' }] } } });
      const clean = await dispatchAgenticCli(['context', 'check-duplicates'], { cwd: dir });
      assert.equal(clean.ok, true);
      assert.match(clean.rawText ?? '', /duplicates: files=3 items=2 exact=0 near\(>=0\.85\)=0 ignored=1/);
      const cleanJson = await dispatchAgenticCli(['context', 'check-duplicates', '--json'], { cwd: dir });
      assert.equal(cleanJson.ok, true);
      assert.equal(cleanJson.rawText, undefined);
      assert.deepEqual(
        { ok: (cleanJson.body.data as { ok: boolean }).ok, ignored: (cleanJson.body.data as { ignored: number }).ignored },
        { ok: true, ignored: 1 },
      );
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('should return exit 2 for missing, empty, or invalid duplicate config', async () => {
    const cases = [
      { config: { aiContext: {} }, message: /not configured/ },
      { config: { aiContext: { duplicates: { roots: [] } } }, message: /at least one root/ },
      { config: { aiContext: { duplicates: { roots: ['docs'], jaccardThreshold: 2 } } }, message: /jaccardThreshold/ },
    ];
    for (const testCase of cases) {
      const dir = makeRepo(testCase.config);
      try {
        const result = await dispatchAgenticCli(['context', 'check-duplicates'], { cwd: dir });
        assert.equal(result.ok, false);
        assert.equal(result.exitCode, 2);
        assert.match(result.body.message, testCase.message);
      } finally {
        fs.rmSync(dir, { recursive: true, force: true });
      }
    }
  });
});
