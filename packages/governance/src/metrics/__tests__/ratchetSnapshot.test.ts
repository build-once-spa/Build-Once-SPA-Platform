import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import ts from 'typescript';
import { evaluateInvariantRatchet } from '../ratchet.ts';
import { captureRatchetSnapshot, RATCHET_BASELINE_REL_PATH, writeRatchetSnapshot } from '../ratchetSnapshot.ts';

const tempDirs: string[] = [];

const makeDir = (): string => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-ratchet-snap-'));
  tempDirs.push(dir);
  return dir;
};

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('ratchetSnapshot', () => {
  it('captures legacy cycles, oversized files, and type suppressions and writes baseline JSON', () => {
    const dir = makeDir();
    fs.mkdirSync(path.join(dir, 'src', 'utils'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'src', 'a.ts'), "import { b } from './b.ts';\nexport const a = (x: any) => x ?? b;\n");
    const tsSuppressComment = `// ${'@ts'}-ignore`;
    fs.writeFileSync(path.join(dir, 'src', 'b.ts'), `import { a } from './a.ts';\n${tsSuppressComment}\nexport const b = a(1);\n`);
    const bigLines = Array.from({ length: 260 }, (_, i) => `export const v${i} = ${i};`).join('\n');
    fs.writeFileSync(path.join(dir, 'src', 'utils', 'legacyBig.ts'), bigLines);

    const baseline = captureRatchetSnapshot(ts, { rootDir: dir });
    assert.ok(baseline.cycles.length >= 1);
    assert.deepEqual(baseline.oversizedFiles, ['src/utils/legacyBig.ts:1']);
    assert.deepEqual(baseline.typeSuppressions, ['src/a.ts:2', 'src/b.ts:2']);

    const writtenPath = writeRatchetSnapshot(dir, baseline);
    assert.equal(writtenPath, path.join(dir, RATCHET_BASELINE_REL_PATH));
    assert.equal(fs.existsSync(writtenPath), true);

    const cleanReport = evaluateInvariantRatchet({ scope: 'repo', baseline, current: baseline });
    assert.equal(cleanReport.ok, true);
    assert.ok(cleanReport.legacyUntouched >= 4);

    const regressed = {
      ...baseline,
      typeSuppressions: [...baseline.typeSuppressions, 'src/newFile.ts:5'],
    };
    const failReport = evaluateInvariantRatchet({ scope: 'repo', baseline, current: regressed });
    assert.equal(failReport.ok, false);
    assert.equal(failReport.regressions.length, 1);
    assert.equal(failReport.regressions[0]?.category, 'type-suppression');
  });
});
