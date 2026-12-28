import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import ts from 'typescript';
import { DEFAULT_STRUCTURE_CONFIG } from '#config/defaults/lintDefaults.ts';
import { runV249StructureChecks } from '../v249Checks.ts';

const tempDirs: string[] = [];

function makeTempDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

after(() => {
  for (const dir of tempDirs) fs.rmSync(dir, { recursive: true, force: true });
});

describe('runV249StructureChecks', () => {
  it('returns empty when all v2.49 toggles remain off by default', () => {
    const dir = makeTempDir('v249-off-');
    fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'src', 'worker.ts'), 'export function run(): number { return 1; }\n');

    const hits = runV249StructureChecks(ts, dir, new Set(), new Set(), new Set(), DEFAULT_STRUCTURE_CONFIG);
    assert.deepEqual(hits, []);
  });

  it('dispatches enabled v2.49 checks deterministically', () => {
    const dir = makeTempDir('v249-on-');
    fs.mkdirSync(path.join(dir, 'src', 'lib'), { recursive: true });
    fs.mkdirSync(path.join(dir, '.github', 'ISSUE_TEMPLATE'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'demo', version: '1.0.0' }));
    fs.writeFileSync(path.join(dir, 'src', 'lib', 'helper.ts'), "import { x } from '../../other.ts';\nexport function f(): number { return Number(x); }\n");
    fs.writeFileSync(path.join(dir, '.github', 'ISSUE_TEMPLATE', 'task.yml'), 'name: Task\nassignees:\n  - alice\n');

    const hits = runV249StructureChecks(ts, dir, new Set(), new Set(), new Set(), {
      ...DEFAULT_STRUCTURE_CONFIG,
      mode: 'enforce',
      sourceRoots: ['src'],
      requireMirroredUnitTests: true,
      subpathAbsoluteImports: true,
      assignAtStart: true,
    });

    assert.ok(hits.some((h) => h.includes('RFC-001-GRANULAR-COLOCATED-UNIT-TESTS')));
    assert.ok(hits.some((h) => h.includes('RFC-001-SUBPATH-ABSOLUTE-IMPORTS')));
    assert.ok(hits.some((h) => h.includes('RFC-001-ASSIGN-AT-WORK-START')));
  });
});
