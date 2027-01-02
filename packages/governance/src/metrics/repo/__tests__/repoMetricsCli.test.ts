import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { executeMetricsCli, parseMetricsCliArgs } from '../repoMetricsCli.ts';

describe('repoMetricsCli', () => {
  it('captures multi-repo snapshots, writes json/md artifacts, and computes diffs', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-rm-cli-'));
    try {
      const repoA = path.join(dir, 'repo-a');
      fs.mkdirSync(path.join(repoA, 'src'), { recursive: true });
      fs.writeFileSync(path.join(repoA, 'package.json'), JSON.stringify({ name: 'repo-a', type: 'module' }));
      fs.writeFileSync(path.join(repoA, 'src', 'index.ts'), 'export const a = () => 1;\n');

      const parsed = parseMetricsCliArgs([
        'capture',
        '--repo',
        repoA,
        '--cmd',
        'node -e "process.exit(0)"',
        '--json',
        'out.json',
        '--md',
        'out.md',
      ]);
      assert.equal(parsed.subcommand, 'capture');
      assert.equal(parsed.roots.length, 1);
      assert.equal(parsed.commands.length, 1);

      const cap = await executeMetricsCli([
        'capture',
        '--repo',
        repoA,
        '--json',
        'before.json',
        '--md',
        'before.md',
      ], dir);
      assert.equal(cap.ok, true);
      assert.equal(fs.existsSync(path.join(dir, 'before.json')), true);
      assert.equal(fs.existsSync(path.join(dir, 'before.md')), true);

      const capStdout = await executeMetricsCli(['capture', '--root', repoA, '--json'], dir);
      assert.equal(capStdout.ok, true);
      assert.equal(capStdout.rawText, undefined);

      const diffRes = await executeMetricsCli([
        'diff',
        '--before',
        'before.json',
        '--after',
        'before.json',
        '--json',
        'diff.json',
        '--md',
        'diff.md',
      ], dir);
      assert.equal(diffRes.ok, true);
      assert.equal(fs.existsSync(path.join(dir, 'diff.json')), true);
      assert.equal(fs.existsSync(path.join(dir, 'diff.md')), true);

      const legacyBaseline = JSON.parse(fs.readFileSync(path.join(dir, 'before.json'), 'utf8')) as {
        schemaVersion: string;
        capturedAt: string;
        repos: unknown[];
      };
      legacyBaseline.schemaVersion = '1.0';
      fs.writeFileSync(path.join(dir, 'legacy-v10.json'), JSON.stringify(legacyBaseline));
      const compatDiff = await executeMetricsCli([
        'diff',
        '--before',
        'legacy-v10.json',
        '--after',
        'before.json',
      ], dir);
      assert.equal(compatDiff.ok, true);

      const badDiff = await executeMetricsCli([
        'diff',
        '--before',
        'missing.json',
        '--after',
        'before.json',
      ], dir);
      assert.equal(badDiff.ok, false);
      assert.equal(badDiff.exitCode, 2);

      const badSub = await executeMetricsCli(['unknown'], dir);
      assert.equal(badSub.ok, false);
      assert.equal(badSub.exitCode, 2);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
