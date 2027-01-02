import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { dispatchAgenticCli } from '#agentic/cli/router';
import type { SemanticReviewerPort } from '#agentic/semanticReview/types';

const tempDirs: string[] = [];

const makeTempDir = (): string => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agentic-semantic-review-'));
  tempDirs.push(dir);
  return dir;
};

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('semantic-review CLI controller', () => {
  it('lists registered rubrics and supports deterministic --select-only mode', async () => {
    const listRes = await dispatchAgenticCli(['semantic-review', '--list-rubrics', '--json']);
    assert.equal(listRes.statusCode, 200);
    assert.equal(listRes.ok, true);

    const dir = makeTempDir();
    const inputPath = path.join(dir, 'modules.json');
    fs.writeFileSync(
      inputPath,
      JSON.stringify({
        targetRef: 'pr-415',
        modules: [{
          path: 'src/a.ts',
          loc: 120,
          churn: 4,
          exportedSymbols: 3,
        }],
      }),
      'utf8',
    );

    const selectRes = await dispatchAgenticCli(
      ['semantic-review', '--input', inputPath, '--select-only', '--json'],
      { cwd: dir },
    );
    assert.equal(selectRes.statusCode, 200);
    assert.equal(selectRes.ok, true);
  });

  it('fails closed without partial writes when no reviewer is configured', async () => {
    const dir = makeTempDir();
    const inputPath = path.join(dir, 'modules.json');
    const outPath = path.join(dir, 'out', 'review.json');
    fs.writeFileSync(
      inputPath,
      JSON.stringify([{
        path: 'src/a.ts',
        loc: 50,
        churn: 1,
        exportedSymbols: 1,
      }]),
      'utf8',
    );

    const res = await dispatchAgenticCli(
      [
        'semantic-review',
        '--input',
        inputPath,
        '--out',
        outPath,
        '--json',
      ],
      { cwd: dir },
    );
    assert.equal(res.ok, false);
    assert.equal(res.exitCode, 1);
    assert.equal(res.body.type, 'UNCONFIGURED_REVIEWER');
    assert.equal(fs.existsSync(outPath), false);
  });

  it('writes validated JSON output when an injectable semanticReviewer is provided', async () => {
    const dir = makeTempDir();
    const inputPath = path.join(dir, 'modules.json');
    const outPath = path.join(dir, 'review.json');
    fs.writeFileSync(
      inputPath,
      JSON.stringify([{
        path: 'src/a.ts',
        loc: 50,
        churn: 2,
        exportedSymbols: 2,
      }]),
      'utf8',
    );

    const fakeReviewer: SemanticReviewerPort = {
      review: async ({ evidencePacket, rubric }) => ({
        modelId: 'fake-cli-model',
        findings: [
          {
            evidenceId: evidencePacket.selectedEvidence[0]?.evidenceId ?? '',
            path: 'src/a.ts',
            criterionId: rubric.criteria[0]?.id ?? '',
            severity: 'low',
            summary: 'Check boundary export.',
            recommendation: 'Keep export minimal.',
            confidence: 0.75,
          },
        ],
      }),
    };

    const res = await dispatchAgenticCli(
      [
        'semantic-review',
        '--input',
        inputPath,
        '--out',
        outPath,
        '--json',
      ],
      { cwd: dir, serviceOverrides: { semanticReviewer: fakeReviewer } },
    );
    assert.equal(res.statusCode, 200);
    assert.equal(res.ok, true);
    assert.equal(res.exitCode, 0);
    assert.equal(fs.existsSync(outPath), true);

    const missing = await dispatchAgenticCli(['semantic-review'], { cwd: dir });
    assert.equal(missing.exitCode, 2);
  });
});
