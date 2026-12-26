import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { dispatchGovernanceCli } from '../index.ts';

const VALID_MERGE_QUEUE = `## Fan-out Merge Queue

### Merge Queue (dependency order — plan only, not pre-authorization)

Each merge still requires fresh single-use explicit approval (RFC-004 Zone 1). This queue fixes only order, prerequisites, and stop conditions; it does not authorize any merge.

**Linear suggested order (repo-qualified PR links):**

1. **[bbcawodu/engineering-rfcs#82](https://github.com/bbcawodu/engineering-rfcs/pull/82)** — org release docs + docUrl metadata fix.
   - Prereq: all checks green; manifest parity passes on main.
   - Rationale: canonical org reference should match tag docs; no code dependency on pin PRs.
2. **[build-once-spa/Build-Once-SPA-Platform#204](https://github.com/build-once-spa/Build-Once-SPA-Platform/pull/204)** — governance config + reusable workflow default.
   - Prereq: #1 merged (queue hygiene); #204 checks green; tag resolves to manifest v2.38.
   - Rationale: reusable workflow defaults must land before downstream pins so callers and defaults agree.
3. **[bbcawodu/ai-context#34](https://github.com/bbcawodu/ai-context/pull/34)** — personal context source pin.
   - Prereq: #34 checks green; independent of pin PRs.
   - Rationale: generated dist adapters feed workspace context only after approval-gated install:local.

Post-step verification: after each approved merge, verify exact-SHA post-merge runs are green before proceeding; stop if any required run is pending, failed, or unexpectedly skipped.
`;

const INCIDENT_HANDOFF = `## Top-ranked tickets

| Rank | Ticket | Score |
| --- | --- | --- |
| 1 | Platform#214 | 14 |
| 2 | Platform#215 | 14 |
| 3 | platform#75 | 10 |
`;

const VALID_HANDOFF = `## Ticket completion report

**Commands/Method:** \`gh pr list --state open --json number,headRefName,mergeable\` — source: open PRs in target repos; computed: dependency order by base branch and exact-SHA check state.
**Progress/Checkpoints:**
- start: read ticket scope and claimed assignee.
- transition: ran governance tests and pushed feature branch.
- done: opened linked PR with local verification evidence.

## Verification

All checks green after final edit.
`;

const FILLER_MERGE_QUEUE = `### Merge Queue

1. [PR one](https://github.com/acme/demo/pull/1) — TBD
2. [PR two](https://github.com/acme/demo/pull/2) — placeholder

Rationale: TBD
Prerequisites: todo
Stop conditions: n/a
Post-merge: pending
Plan only, requires approval.
`;

describe('merge-queue handoff gate (RFC-004 §4.10)', () => {
  it('should pass a complete queue and extract ordered linked targets', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-mq-'));
    try {
      fs.writeFileSync(path.join(dir, 'HANDOFF.md'), VALID_MERGE_QUEUE);
      const res = await dispatchGovernanceCli(['check-merge-queue', '--file', 'HANDOFF.md', '--format', 'markdown'], { cwd: dir });
      assert.equal(res.ok, true);
      const data = res.body.data as { ok: boolean; kind: string; targets: string[] };
      assert.equal(data.ok, true);
      assert.equal(data.kind, 'merge-queue');
      assert.equal(data.targets.length, 3);
      assert.match(res.rawText ?? '', /PASS merge-queue gate/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('should fail closed when a multi-target handoff omits the merge queue block', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-mq-'));
    try {
      fs.writeFileSync(path.join(dir, 'handoff.md'), '# Handoff\n\nReady to merge: PR 1, PR 2.\n');
      const res = await dispatchGovernanceCli(['check-merge-queue', '--file', 'handoff.md'], { cwd: dir });
      assert.equal(res.ok, false);
      assert.equal(res.statusCode, 422);
      const data = res.body.data as { findings: Array<{ code: string }> };
      assert.ok(data.findings.some((finding) => finding.code === 'merge-queue-missing'));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('should reject placeholder filler and missing semantic fields instead of counting headings only', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-mq-'));
    try {
      fs.writeFileSync(path.join(dir, 'queue.md'), FILLER_MERGE_QUEUE);
      const res = await dispatchGovernanceCli(['check-merge-queue', '--file', 'queue.md'], { cwd: dir });
      assert.equal(res.ok, false);
      const data = res.body.data as { findings: Array<{ code: string }> };
      const codes = new Set(data.findings.map((finding) => finding.code));
      assert.ok(codes.has('merge-queue-filler-detected'));
      assert.ok(codes.has('merge-queue-rationale-missing'));
      assert.ok(codes.has('merge-queue-prerequisites-missing'));
      assert.ok(codes.has('merge-queue-stop-conditions-missing'));
      assert.ok(codes.has('merge-queue-post-verification-missing'));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('should accept the anti-ceremony exemption for independent single-step work', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-mq-'));
    try {
      fs.writeFileSync(path.join(dir, 'handoff.md'), '# Handoff\n\nNo ordered merge queue required — single-step docs fix.\n');
      const res = await dispatchGovernanceCli(['check-merge-queue', '--file', 'handoff.md'], { cwd: dir });
      assert.equal(res.ok, true);
      const data = res.body.data as { kind: string };
      assert.equal(data.kind, 'no-ordered-queue-required');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('should fail with a usage error when the input file flag or file is missing', async () => {
    const missingFlag = await dispatchGovernanceCli(['check-merge-queue'], { cwd: os.tmpdir() });
    assert.equal(missingFlag.statusCode, 400);
    const missingFile = await dispatchGovernanceCli(['check-merge-queue', '--file', 'nope.md'], { cwd: os.tmpdir() });
    assert.equal(missingFile.statusCode, 400);
  });
});

describe('handoff provenance gate (RFC-004 §4.11)', () => {
  it('should flag the silent ranking table incident missing commands/method and checkpoints', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-prov-'));
    try {
      fs.writeFileSync(path.join(dir, 'incident.md'), INCIDENT_HANDOFF);
      const res = await dispatchGovernanceCli(['check-handoff', '--file', 'incident.md'], { cwd: dir });
      assert.equal(res.ok, false);
      assert.equal(res.statusCode, 422);
      const data = res.body.data as { findings: Array<{ code: string }> };
      const codes = data.findings.map((finding) => finding.code);
      assert.ok(codes.includes('handoff-provenance-missing'));
      assert.ok(codes.includes('handoff-checkpoints-missing'));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('should accept a corrected handoff with observable commands/method and checkpoint summary', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-prov-'));
    try {
      fs.writeFileSync(path.join(dir, 'report.md'), VALID_HANDOFF);
      const res = await dispatchGovernanceCli(['check-handoff', '--file', 'report.md', '--format', 'markdown'], { cwd: dir });
      assert.equal(res.ok, true);
      assert.match(res.rawText ?? '', /PASS handoff provenance gate/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('should reject vague method labels with no observable command or computation provenance', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-prov-'));
    try {
      fs.writeFileSync(path.join(dir, 'vague.md'), '**Commands/Method:** Used tools to look at things carefully.\n**Progress/Checkpoints:** done.\n');
      const res = await dispatchGovernanceCli(['check-handoff', '--file', 'vague.md'], { cwd: dir });
      assert.equal(res.ok, false);
      const data = res.body.data as { findings: Array<{ code: string }> };
      const codes = data.findings.map((finding) => finding.code);
      assert.ok(codes.includes('handoff-provenance-unobservable'));
      assert.ok(codes.includes('handoff-checkpoints-missing'));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('should print a reusable template that itself passes the gate', async () => {
    const tpl = await dispatchGovernanceCli(['check-handoff', '--template']);
    assert.equal(tpl.ok, true);
    assert.match(tpl.rawText ?? '', /Commands\/Method/);
    assert.match(tpl.rawText ?? '', /Progress\/Checkpoints/);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-prov-'));
    try {
      fs.writeFileSync(path.join(dir, 'tpl.md'), tpl.rawText ?? '');
      const res = await dispatchGovernanceCli(['check-handoff', '--file', 'tpl.md'], { cwd: dir });
      assert.equal(res.ok, true);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
