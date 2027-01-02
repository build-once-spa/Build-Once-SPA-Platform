import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { classifyPackageRuntime } from '../runtimeEngineClassifier.ts';

const withTempPkg = (setup: (dir: string) => void): void => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-v257-cls-'));
  try {
    setup(dir);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
};

describe('runtimeEngineClassifier', () => {
  it('classifies private root/app packages as class-c-private', () => {
    withTempPkg((dir) => {
      fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'src', 'index.ts'), "import fs from 'node:fs';\nexport const x = fs;\n");
      assert.equal(classifyPackageRuntime(dir, {
        name: 'mono',
        private: true,
        bin: { cli: './bin/cli.mjs' },
      }).runtimeClass, 'class-c-private');
    });
  });

  it('classifies packages with bin, gypfile, or non-test node:* imports as class-b-node', () => {
    withTempPkg((dir) => {
      const binRes = classifyPackageRuntime(dir, { name: '@o/cli', bin: './bin/cli.mjs' });
      assert.equal(binRes.runtimeClass, 'class-b-node');
      assert.equal(binRes.hasBin, true);
      const gypRes = classifyPackageRuntime(dir, { name: '@o/native', gypfile: true });
      assert.equal(gypRes.runtimeClass, 'class-b-node');
      assert.equal(gypRes.hasGypfile, true);

      fs.mkdirSync(path.join(dir, 'src', 'sub'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'src', 'sub', 'io.ts'), "import {\n  createHash,\n} from 'node:crypto';\nexport const h = createHash;\n");
      const nodeRes = classifyPackageRuntime(dir, { name: '@o/cdk-construct' });
      assert.equal(nodeRes.runtimeClass, 'class-b-node');
      assert.deepEqual(nodeRes.nodeProtocolImports, ['node:crypto']);
    });
  });

  it('classifies pure browser/isomorphic packages as class-a-browser ignoring tests and comments', () => {
    withTempPkg((dir) => {
      fs.mkdirSync(path.join(dir, 'src', '__tests__'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'src', 'index.ts'), "// import fs from 'node:fs';\nexport const add = (a: number, b: number): number => a + b;\n");
      fs.writeFileSync(path.join(dir, 'src', '__tests__', 'index.test.ts'), "import fs from 'node:fs';\nvoid fs;\n");
      const res = classifyPackageRuntime(dir, { name: '@o/math' });
      assert.equal(res.runtimeClass, 'class-a-browser');
      assert.deepEqual([res.hasBin, res.hasGypfile, res.nodeProtocolImports.length], [false, false, 0]);
    });
  });
});
