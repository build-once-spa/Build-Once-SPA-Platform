import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { checkClickableReferences, checkExplicitMergeQueueArtifacts } from '../referenceAndQueueCheck.ts';

function withTempDir(run: (dir: string) => void): void {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ref-queue-check-'));
  try {
    run(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const VALID_QUEUE = `## Merge Queue

Plan only — each merge requires fresh Zone 1 explicit human approval before execution.

1. **[org/platform#10](https://github.com/org/platform/pull/10)** — publish upstream package.
   - Prereq: CI checks green on main.
   - Rationale: downstream consumers depend on the published governance contract before upgrading.
2. **[org/consumer#11](https://github.com/org/consumer/pull/11)** — bump governance dependency.
   - Prereq: #10 merged and published.
   - Rationale: consumes platform contract published in step 1 and verifies downstream integration.

Stop conditions: abort immediately if any post-merge workflow fails or skips.
Post-merge verification: verify exact-SHA production checks are green before starting step 2.
`;

describe('checkClickableReferences (RFC-004-CLICKABLE-REFERENCE-HYGIENE)', () => {
  it('passes valid clickable links, bare URLs, fenced blocks, and excluded directories', () => {
    withTempDir((dir) => {
      fs.mkdirSync(path.join(dir, 'docs', 'archive'), { recursive: true });
      fs.mkdirSync(path.join(dir, 'docs', 'post-mortems'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'docs', 'guide.md'), '# Guide\n');
      fs.writeFileSync(
        path.join(dir, 'README.md'),
        [
          '# Demo',
          'Read [the guide](docs/guide.md#intro) or visit [repo](https://github.com/org/repo).',
          'Bare URL: https://github.com/org/repo/issues/1',
          '```md',
          '`https://github.com/org/fenced` and [broken](missing-in-fence.md)',
          '```',
        ].join('\n'),
      );
      fs.writeFileSync(path.join(dir, 'docs', 'CHANGELOG.md'), '`https://github.com/org/old`');
      fs.writeFileSync(path.join(dir, 'docs', 'archive', 'old.md'), '[dead](nope.md)');
      fs.writeFileSync(path.join(dir, 'docs', 'post-mortems', 'pm.md'), '[dead](nope.md)');

      const hits = checkClickableReferences(dir);
      assert.deepEqual(hits, []);
    });
  });

  it('flags backtick-wrapped raw URLs and broken relative file links outside code blocks', () => {
    withTempDir((dir) => {
      fs.mkdirSync(path.join(dir, '.github'), { recursive: true });
      fs.mkdirSync(path.join(dir, 'docs'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'README.md'), 'See `https://github.com/org/repo/pull/12` for context.\n');
      fs.writeFileSync(path.join(dir, '.github', 'PULL_REQUEST_TEMPLATE.md'), 'Check [checklist](docs/missing.md).\n');

      const hits = checkClickableReferences(dir);
      assert.equal(hits.length, 2);
      assert.ok(hits.some((h) => h.includes('README.md:1:') && h.includes('(RFC-004-CLICKABLE-REFERENCE-HYGIENE)')));
      assert.ok(hits.some((h) => h.includes('.github/PULL_REQUEST_TEMPLATE.md:1:') && h.includes('(RFC-004-CLICKABLE-REFERENCE-HYGIENE)')));
    });
  });
});

describe('checkExplicitMergeQueueArtifacts (RFC-004-EXPLICIT-INSTRUCTIONS-AND-MERGE-QUEUES)', () => {
  it('passes absent artifacts, valid explicit queues, and justified exemptions', () => {
    withTempDir((dir) => {
      assert.deepEqual(checkExplicitMergeQueueArtifacts(dir), []);

      fs.writeFileSync(path.join(dir, 'HANDOFF.md'), VALID_QUEUE);
      assert.deepEqual(checkExplicitMergeQueueArtifacts(dir), []);

      fs.writeFileSync(path.join(dir, 'HANDOFF.md'), '# Handoff\n\nNo ordered merge queue required — single-repo docs fix.\n');
      assert.deepEqual(checkExplicitMergeQueueArtifacts(dir), []);
    });
  });

  it('flags vague prose Merge Queue sections missing numbered linked targets and stop conditions', () => {
    withTempDir((dir) => {
      fs.writeFileSync(path.join(dir, 'HANDOFF.md'), '# Handoff\n\n## Merge Queue\n\nMerge platform first, then consumer.\n');
      const hits = checkExplicitMergeQueueArtifacts(dir);
      assert.ok(hits.length >= 1);
      assert.ok(hits.every((h) => h.startsWith('HANDOFF.md:3:') && h.endsWith('(RFC-004-EXPLICIT-INSTRUCTIONS-AND-MERGE-QUEUES)')));
    });
  });
});
