import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { HANDOFF_ARTIFACT_TEMPLATE, validateHandoffArtifacts } from '../handoff/index.ts';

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

describe('handoff artifact gate — merge-queue rule pack (RFC-004 §4.10)', () => {
  it('should pass a complete queue and extract ordered linked targets', () => {
    const result = validateHandoffArtifacts(VALID_MERGE_QUEUE, { require: 'merge-queue' });
    assert.equal(result.ok, true);
    assert.equal(result.kind, 'merge-queue');
    assert.equal(result.targets.length, 3);
    assert.deepEqual(result.checks, { mergeQueue: 'pass', provenance: 'skipped' });
  });

  it('should fail closed when a multi-target handoff omits the merge queue block', () => {
    const result = validateHandoffArtifacts('# Handoff\n\nReady to merge: PR 1, PR 2.\n', { require: 'merge-queue' });
    assert.equal(result.ok, false);
    assert.ok(result.findings.some((finding) => finding.code === 'merge-queue-missing'));
  });

  it('should reject placeholder filler and missing semantic fields instead of counting headings only', () => {
    const result = validateHandoffArtifacts(FILLER_MERGE_QUEUE, { require: 'merge-queue' });
    assert.equal(result.ok, false);
    const codes = new Set(result.findings.map((finding) => finding.code));
    assert.ok(codes.has('merge-queue-filler-detected'));
    assert.ok(codes.has('merge-queue-rationale-missing'));
    assert.ok(codes.has('merge-queue-prerequisites-missing'));
    assert.ok(codes.has('merge-queue-stop-conditions-missing'));
    assert.ok(codes.has('merge-queue-post-verification-missing'));
  });

  it('should accept the anti-ceremony exemption for independent single-step work', () => {
    const result = validateHandoffArtifacts('# Handoff\n\nNo ordered merge queue required — single-step docs fix.\n', { require: 'merge-queue' });
    assert.equal(result.ok, true);
    assert.equal(result.kind, 'no-ordered-queue-required');
  });

  it('should reject an exemption without a concrete rationale', () => {
    const result = validateHandoffArtifacts('# Handoff\n\nNo ordered merge queue required — independent.\n', { require: 'merge-queue' });
    assert.equal(result.ok, false);
    assert.ok(result.findings.some((finding) => finding.code === 'merge-queue-exemption-rationale-missing'));
  });
});

describe('handoff artifact gate — provenance rule pack (RFC-004 §4.11)', () => {
  it('should flag the silent ranking table incident missing commands/method and checkpoints', () => {
    const result = validateHandoffArtifacts(INCIDENT_HANDOFF, { require: 'provenance' });
    assert.equal(result.ok, false);
    const codes = result.findings.map((finding) => finding.code);
    assert.ok(codes.includes('handoff-provenance-missing'));
    assert.ok(codes.includes('handoff-checkpoints-missing'));
  });

  it('should accept a corrected handoff with observable commands/method and checkpoint summary', () => {
    const result = validateHandoffArtifacts(VALID_HANDOFF, { require: 'provenance' });
    assert.equal(result.ok, true);
    assert.deepEqual(result.checks, { mergeQueue: 'skipped', provenance: 'pass' });
  });

  it('should reject vague method labels with no observable command or computation provenance', () => {
    const result = validateHandoffArtifacts('**Commands/Method:** Used tools to look at things carefully.\n**Progress/Checkpoints:** done.\n', { require: 'provenance' });
    assert.equal(result.ok, false);
    const codes = result.findings.map((finding) => finding.code);
    assert.ok(codes.includes('handoff-provenance-unobservable'));
    assert.ok(codes.includes('handoff-checkpoints-missing'));
  });

  it('should accept the reusable template under default all-rules validation', () => {
    const result = validateHandoffArtifacts(HANDOFF_ARTIFACT_TEMPLATE);
    assert.equal(result.ok, true);
    assert.equal(result.kind, 'no-ordered-queue-required');
    assert.deepEqual(result.checks, { mergeQueue: 'pass', provenance: 'pass' });
  });

  it('should tell the user to surface the template report in the user-visible message', () => {
    assert.match(HANDOFF_ARTIFACT_TEMPLATE, /User-Visible Channel/);
    assert.match(HANDOFF_ARTIFACT_TEMPLATE, /not only in tool logs, files, or HANDOFF\.md writes/);
    assert.match(HANDOFF_ARTIFACT_TEMPLATE, /\*\*Running:\*\*/);
    assert.match(HANDOFF_ARTIFACT_TEMPLATE, /\n  - \*\*Why:\*\* <brief reason>/);
    assert.match(HANDOFF_ARTIFACT_TEMPLATE, /Why:/);
    assert.match(HANDOFF_ARTIFACT_TEMPLATE, /Completion end-state:/);
    assert.match(HANDOFF_ARTIFACT_TEMPLATE, /link to executed script/);
    assert.match(HANDOFF_ARTIFACT_TEMPLATE, /Separate completed checkpoints with a clear/);
    assert.match(HANDOFF_ARTIFACT_TEMPLATE, /Start each checkpoint with/);
    assert.match(HANDOFF_ARTIFACT_TEMPLATE, /Immediately publish clickable links to candidate PRs/);
    assert.match(HANDOFF_ARTIFACT_TEMPLATE, /detailed report with candidate PR links/);
    assert.match(HANDOFF_ARTIFACT_TEMPLATE, /repeat the links in subsequent status updates/);
    assert.match(HANDOFF_ARTIFACT_TEMPLATE, /package release\/publish PR/);
    assert.match(HANDOFF_ARTIFACT_TEMPLATE, /changeset-release\/main/);
  });
});
