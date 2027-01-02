import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { dispatchAgenticCli } from '../index.ts';

const VALID_QUEUE = `### Merge Queue (plan only, not pre-authorization)

Each merge requires fresh explicit approval (Zone 1). This queue does not authorize any merge.

1. [acme/demo#1](https://github.com/acme/demo/pull/1) — platform change.
   - Prereq: all checks green on main.
   - Rationale: reusable workflow defaults must land before consumer PRs.
2. [acme/demo#2](https://github.com/acme/demo/pull/2) — consumer change.
   - Prereq: #1 merged with post-merge runs green; #2 checks green.
   - Rationale: consumer depends on the reusable workflow default above.

Post-step verification: after each approved merge verify exact-SHA runs are green. Stop conditions: halt if any required run is failed, pending, or unexpectedly skipped.
`;

function tempFile(name: string, content: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agentic-handoff-gate-'));
  const file = path.join(dir, name);
  fs.writeFileSync(file, content);
  return file;
}

describe('build-once-agentic context handoff artifact gate', () => {
  it('should print a reusable template that passes the full gate', async () => {
    const template = await dispatchAgenticCli(['context', 'handoff', '--template']);
    assert.equal(template.ok, true);
    assert.match(template.rawText ?? '', /Commands\/Method/);
    assert.match(template.rawText ?? '', /Progress\/Checkpoints/);

    const file = tempFile('report.md', template.rawText ?? '');
    try {
      const checked = await dispatchAgenticCli(['context', 'handoff', '--check', file]);
      assert.equal(checked.ok, true);
      assert.match(checked.rawText ?? '', /PASS handoff artifact gate/);
    } finally {
      fs.rmSync(path.dirname(file), { recursive: true, force: true });
    }
  });


  it('should honor workLog false from repo config in template output', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agentic-worklog-'));
    try {
      fs.writeFileSync(path.join(dir, 'build-once-spa.config.json'), JSON.stringify({ workLog: false }));
      const res = await dispatchAgenticCli(['context', 'handoff', '--template'], { cwd: dir });
      assert.equal(res.ok, true);
      assert.doesNotMatch(res.rawText ?? '', /Separate completed checkpoints/);
      assert.match(res.rawText ?? '', /Progress\/Checkpoints/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('should flag the silent ranking incident and return findings in JSON mode', async () => {
    const file = tempFile('incident.md', '## Ranking Results\n\n| Rank | Ticket |\n|---|---|\n| 1 | Platform#214 |\n');
    try {
      const result = await dispatchAgenticCli(['context', 'handoff', '--check', file, '--json']);
      assert.equal(result.ok, false);
      assert.equal(result.exitCode, 1);
      assert.equal(result.rawText, undefined);
      const data = result.body.data as { findings: Array<{ code: string }> };
      const codes = data.findings.map((finding) => finding.code);
      assert.ok(codes.includes('handoff-provenance-missing'));
      assert.ok(codes.includes('handoff-checkpoints-missing'));
    } finally {
      fs.rmSync(path.dirname(file), { recursive: true, force: true });
    }
  });

  it('should support merge-queue-only and provenance-only requirement modes', async () => {
    const queueFile = tempFile('queue.md', VALID_QUEUE);
    try {
      const mergeOnly = await dispatchAgenticCli([
        'context',
        'handoff',
        '--check',
        queueFile,
        '--require',
        'merge-queue',
      ]);
      assert.equal(mergeOnly.ok, true);
      const provenanceOnly = await dispatchAgenticCli([
        'context',
        'handoff',
        '--check',
        queueFile,
        '--require',
        'provenance',
      ]);
      assert.equal(provenanceOnly.ok, false);
    } finally {
      fs.rmSync(path.dirname(queueFile), { recursive: true, force: true });
    }
  });

  it('should exit 2 for missing check file or invalid requirement', async () => {
    const missing = await dispatchAgenticCli([
      'context',
      'handoff',
      '--check',
      'missing.md',
    ], { cwd: os.tmpdir() });
    assert.equal(missing.exitCode, 2);
    const file = tempFile('report.md', 'ok');
    try {
      const invalid = await dispatchAgenticCli([
        'context',
        'handoff',
        '--check',
        file,
        '--require',
        'bogus',
      ]);
      assert.equal(invalid.exitCode, 2);
    } finally {
      fs.rmSync(path.dirname(file), { recursive: true, force: true });
    }
  });
});
