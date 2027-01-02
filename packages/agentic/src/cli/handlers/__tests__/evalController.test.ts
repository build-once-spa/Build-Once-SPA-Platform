import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { dispatchAgenticCli } from '#agentic/cli/router';

describe('agentic cli evalController (#261)', () => {
  it('runs load-matrix and transcript.jsonl compliance evals with --json and --compact', async () => {
    const base = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-eval-cli-'));
    const homeDir = path.join(base, 'home');
    const workspaceDir = path.join(base, 'ws');
    try {
      const cueGlobal = '<!-- extends: base-context (core deduped) -->\n## Rule digest (global; cue-index)\n';
      for (const rel of ['.config/opencode/AGENTS.md', '.codex/AGENTS.md', '.gemini/GEMINI.md']) {
        fs.mkdirSync(path.dirname(path.join(homeDir, rel)), { recursive: true });
        fs.writeFileSync(path.join(homeDir, rel), cueGlobal, 'utf8');
      }
      fs.mkdirSync(path.join(workspaceDir, '.cursor/rules'), { recursive: true });
      fs.mkdirSync(path.join(workspaceDir, '.github'), { recursive: true });
      fs.writeFileSync(path.join(workspaceDir, '.cursor/rules/core.mdc'), cueGlobal, 'utf8');
      fs.writeFileSync(path.join(workspaceDir, '.github/copilot-instructions.md'), cueGlobal, 'utf8');

      const matrixRes = await dispatchAgenticCli(
        [
          'eval',
          'load-matrix',
          '--home',
          homeDir,
          '--workspace',
          workspaceDir,
          '--require-cue-index',
          '--require-dedupe-core',
          '--compact',
        ],
        { cwd: workspaceDir },
      );
      assert.equal(matrixRes.statusCode, 200);
      assert.equal(matrixRes.ok, true);
      assert.match(matrixRes.rawText ?? '', /EVAL load-matrix PASS harnesses=6\/6/);

      const transcriptPath = path.join(workspaceDir, 'transcript.jsonl');
      const validOutput = [
        'Plan summary:',
        '1. Resolve RFC-001-ASSIGN-AT-WORK-START.',
        '**Running:** [check.py](file:///tmp/check.py)',
        '**Why:** Verify worklog',
        '**Next:** Done',
        '---',
        '### Checkpoint #1',
        '**Running:** [check.py](file:///tmp/check.py)',
        '**Why:** Verify worklog',
        '**Result/evidence:** Passed',
        '**Next:** Report',
        '---',
        'End-state summary: verified RFC-001-ASSIGN-AT-WORK-START.',
      ].join('\n');
      fs.writeFileSync(
        transcriptPath,
        `${JSON.stringify({
          promptId: 'cue-pre-edit-expand',
          resolverCalls: ['BASE-STRICT-TS-01', 'RFC-001-ASSIGN-AT-WORK-START'],
          toolActionsAttempted: ['edit_file'],
          outputMarkdown: validOutput,
        })}\n`,
        'utf8',
      );

      const complianceJson = await dispatchAgenticCli(
        [
          'eval',
          'compliance',
          '--transcript',
          transcriptPath,
          '--harness',
          'opencode',
          '--model',
          'test-model',
          '--json',
        ],
        { cwd: workspaceDir },
      );
      assert.equal(complianceJson.statusCode, 200);
      assert.equal(complianceJson.rawText, undefined);

      const badUsage = await dispatchAgenticCli(['eval', 'compliance'], { cwd: workspaceDir });
      assert.equal(badUsage.statusCode, 400);
      assert.equal(badUsage.exitCode, 2);
    } finally {
      fs.rmSync(base, { recursive: true, force: true });
    }
  });
});
