import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { detectDependencyCycles } from '../rfcCycleCheck.ts';

describe('detectDependencyCycles', () => {
  it('detects circular TS module imports and returns empty when acyclic', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-cycle-'));
    try {
      fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'src/a.ts'), "import { b } from './b.ts';\nexport const a = b;\n");
      fs.writeFileSync(path.join(dir, 'src/b.ts'), "import { a } from './a.ts';\nexport const b = a;\n");

      const cycles = detectDependencyCycles(dir);
      assert.equal(cycles.length, 1);
      assert.equal(cycles[0]?.scope, 'module-import');

      fs.writeFileSync(path.join(dir, 'src/b.ts'), 'export const b = 1;\n');
      assert.deepEqual(detectDependencyCycles(dir), []);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
