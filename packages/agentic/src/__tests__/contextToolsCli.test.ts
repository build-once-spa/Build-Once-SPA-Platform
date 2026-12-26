import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { dispatchAgenticCli } from '../index.ts';

const DUPLICATE_LINE = 'The shared contract requires every exported interface to carry a clear JSDoc description line.';

function writeFile(dir: string, rel: string, content: string): void {
  fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
  fs.writeFileSync(path.join(dir, rel), content);
}

function writeConfig(dir: string, config: unknown): void {
  fs.writeFileSync(path.join(dir, 'build-once-spa.config.json'), JSON.stringify(config));
}

function makeRepo(options: { config?: unknown } = {}): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agentic-tools-cli-'));
  writeFile(dir, 'docs/a.md', '# A\n\nAlpha body.\n');
  writeFile(dir, 'docs/b.md', `${DUPLICATE_LINE}\n`);
  writeFile(dir, 'docs/c.md', `${DUPLICATE_LINE}\n`);
  writeFile(
    dir,
    'build-once-spa.config.json',
    JSON.stringify(
      options.config ?? {
        aiContext: {
          bundle: {
            output: 'dist/cli-bundle.md',
            header: '<!-- cli bundle -->',
            title: 'CLI Bundle',
            sections: [
              { kind: 'file', path: 'docs/a.md', heading: '# A Section' },
              { kind: 'directory', path: 'docs', heading: '## Docs', headingTemplate: '### Doc: `{name}`' },
            ],
          },
          duplicates: { roots: ['docs'] },
        },
      },
    ),
  );
  return dir;
}

describe('agentic context bundle CLI', () => {
  it('should dry-run and write configured bundles with deterministic summary output', async () => {
    const dir = makeRepo();
    try {
      const dry = await dispatchAgenticCli(['context', 'bundle', '--dry-run'], { cwd: dir });
      assert.equal(dry.ok, true);
      assert.match(dry.rawText ?? '', /^\[dry-run\] bundle: .*cli-bundle\.md \(\d+ bytes, \d+ entries, 2 sections\)$/);
      assert.equal(fs.existsSync(path.join(dir, 'dist', 'cli-bundle.md')), false);
      const dryData = dry.body.data as { written: boolean; bytes: number; entries: unknown[] };
      assert.equal(dryData.written, false);
      assert.ok(dryData.bytes > 0);
      assert.equal(dryData.entries.length, 4);

      const written = await dispatchAgenticCli(['context', 'bundle'], { cwd: dir });
      assert.equal(written.ok, true);
      assert.match(written.rawText ?? '', /^bundle: .*cli-bundle\.md/);
      const content = fs.readFileSync(path.join(dir, 'dist', 'cli-bundle.md'), 'utf8');
      assert.match(content, /<!-- cli bundle -->/);
      assert.match(content, /# CLI Bundle/);
      assert.match(content, /# A Section/);
      assert.match(content, /Alpha body\./);
      assert.match(content, /### Doc: `b`/);

      const json = await dispatchAgenticCli(['context', 'bundle', '--json'], { cwd: dir });
      assert.equal(json.ok, true);
      assert.equal(json.rawText, undefined);
      const jsonData = json.body.data as { written: boolean; outputPath: string };
      assert.equal(jsonData.written, true);
      assert.equal(jsonData.outputPath, path.join(dir, 'dist', 'cli-bundle.md'));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('should return exit 1 for missing bundle sources and exit 2 for missing bundle config', async () => {
    const missing = makeRepo({
      config: { aiContext: { bundle: { sections: [{ kind: 'file', path: 'missing.md' }] } } },
    });
    const unconfigured = makeRepo({ config: { aiContext: { budgets: { alwaysLoadedBytes: 8000 } } } });
    const empty = makeRepo({ config: { aiContext: { bundle: { sections: [] } } } });
    try {
      const missingResult = await dispatchAgenticCli(['context', 'bundle'], { cwd: missing });
      assert.equal(missingResult.ok, false);
      assert.equal(missingResult.exitCode, 1);
      assert.match(missingResult.body.message, /Bundle source file not found/);
      assert.deepEqual(missingResult.body.data, { code: 'source-missing', path: 'missing.md' });

      const unconfiguredResult = await dispatchAgenticCli(['context', 'bundle'], { cwd: unconfigured });
      assert.equal(unconfiguredResult.ok, false);
      assert.equal(unconfiguredResult.exitCode, 2);

      const emptyResult = await dispatchAgenticCli(['context', 'bundle'], { cwd: empty });
      assert.equal(emptyResult.ok, false);
      assert.equal(emptyResult.exitCode, 2);
    } finally {
      fs.rmSync(missing, { recursive: true, force: true });
      fs.rmSync(unconfigured, { recursive: true, force: true });
      fs.rmSync(empty, { recursive: true, force: true });
    }
  });
});

describe('agentic context check-duplicates CLI', () => {
  it('should report duplicate findings, support verbose output, and clear via ignorePairs', async () => {
    const dir = makeRepo();
    try {
      const failed = await dispatchAgenticCli(['context', 'check-duplicates'], { cwd: dir });
      assert.equal(failed.ok, false);
      assert.equal(failed.exitCode, 1);
      assert.match(failed.rawText ?? '', /duplicates: files=3 items=2 exact=1 near\(>=0\.85\)=0 ignored=0/);
      const failedData = failed.body.data as { ok: boolean; exact: number };
      assert.equal(failedData.ok, false);
      assert.equal(failedData.exact, 1);

      const verbose = await dispatchAgenticCli(['context', 'check-duplicates', '--verbose'], { cwd: dir });
      assert.equal(verbose.ok, false);
      assert.match(verbose.rawText ?? '', /EXACT similarity=1 docs\/b\.md:1 <-> docs\/c\.md:1/);

      writeConfig(dir, {
        aiContext: { duplicates: { roots: ['docs'], ignorePairs: [{ a: 'docs/b.md', b: 'docs/c.md' }] } },
      });
      const clean = await dispatchAgenticCli(['context', 'check-duplicates'], { cwd: dir });
      assert.equal(clean.ok, true);
      assert.match(clean.rawText ?? '', /duplicates: files=3 items=2 exact=0 near\(>=0\.85\)=0 ignored=1/);
      const cleanJson = await dispatchAgenticCli(['context', 'check-duplicates', '--json'], { cwd: dir });
      assert.equal(cleanJson.ok, true);
      assert.equal(cleanJson.rawText, undefined);
      const data = cleanJson.body.data as { ok: boolean; ignored: number };
      assert.equal(data.ok, true);
      assert.equal(data.ignored, 1);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('should return exit 2 for missing or empty duplicate config and RangeError validation', async () => {
    const unconfigured = makeRepo({ config: { aiContext: {} } });
    const empty = makeRepo({ config: { aiContext: { duplicates: { roots: [] } } } });
    const invalid = makeRepo({ config: { aiContext: { duplicates: { roots: ['docs'], jaccardThreshold: 2 } } } });
    try {
      const unconfiguredResult = await dispatchAgenticCli(['context', 'check-duplicates'], { cwd: unconfigured });
      assert.equal(unconfiguredResult.ok, false);
      assert.equal(unconfiguredResult.exitCode, 2);

      const emptyResult = await dispatchAgenticCli(['context', 'check-duplicates'], { cwd: empty });
      assert.equal(emptyResult.ok, false);
      assert.equal(emptyResult.exitCode, 2);

      const invalidResult = await dispatchAgenticCli(['context', 'check-duplicates'], { cwd: invalid });
      assert.equal(invalidResult.ok, false);
      assert.equal(invalidResult.exitCode, 2);
      assert.match(invalidResult.body.message, /jaccardThreshold/);
    } finally {
      fs.rmSync(unconfigured, { recursive: true, force: true });
      fs.rmSync(empty, { recursive: true, force: true });
      fs.rmSync(invalid, { recursive: true, force: true });
    }
  });
});
