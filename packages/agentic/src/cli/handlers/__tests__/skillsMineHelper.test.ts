import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { createAgenticServices } from '#agentic/cli/router';
import { handleSkillsMineSubcommand } from '../skillsMineHelper.ts';

describe('cli/handlers/skillsMineHelper', () => {
  it('mines agy/opencode fixture directories and supports markdown, json, and --out flags', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-skills-mine-cli-'));
    const services = createAgenticServices();
    try {
      const agyDir = path.join(tmp, 'agy');
      fs.mkdirSync(agyDir, { recursive: true });
      fs.writeFileSync(
        path.join(agyDir, 'history.jsonl'),
        [
          JSON.stringify({ display: 'Check gh pr checks status', timestamp: 1700000000000 }),
          JSON.stringify({ display: 'Re-run waiting for status check in gh pr', timestamp: 1700000001000 }),
        ].join('\n'),
        'utf8',
      );

      const outMd = path.join(tmp, 'reports', 'mined.md');
      const mdRes = handleSkillsMineSubcommand({
        command: 'skills',
        args: ['mine'],
        flags: {
          'agy-dir': agyDir,
          'min-occurrences': '2',
          format: 'markdown',
          out: outMd,
        },
        cwd: tmp,
        services,
      });
      assert.equal(mdRes.statusCode, 200);
      assert.equal(mdRes.exitCode, 0);
      assert.match(mdRes.rawText ?? '', /gh-pr-triage/);
      assert.equal(fs.existsSync(outMd), true);

      const jsonRes = handleSkillsMineSubcommand({
        command: 'skills',
        args: ['mine'],
        flags: { 'agy-dir': agyDir, format: 'json' },
        cwd: tmp,
        services,
      });
      assert.equal(jsonRes.statusCode, 200);
      assert.match(jsonRes.rawText ?? '', /"schemaVersion": "1\.0"/);

      const badFmt = handleSkillsMineSubcommand({
        command: 'skills',
        args: ['mine'],
        flags: { format: 'yaml' },
        cwd: tmp,
        services,
      });
      assert.equal(badFmt.exitCode, 2);

      const badMin = handleSkillsMineSubcommand({
        command: 'skills',
        args: ['mine'],
        flags: { 'min-occurrences': '0' },
        cwd: tmp,
        services,
      });
      assert.equal(badMin.exitCode, 2);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
