import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { checkSpaImportBoundaries } from '../spaTopologyImports.ts';

function writeRepo(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-spa-imports-'));
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(dir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content, 'utf8');
  }
  return dir;
}

describe('spaTopologyImports', () => {
  it('flags main, route-to-route, deep cross-feature, upward, and deep-feature imports with file:line', () => {
    const dir = writeRepo({
      'src/main.ts': "import { renderHome } from './routes/home/index.ts';\nrenderHome();\n",
      'src/routes/home/index.ts': "export { renderHome } from './homeView.ts';\n",
      'src/routes/home/homeView.ts': "import { details } from '../details/view.ts';\nexport const home = details;\n",
      'src/routes/details/view.ts': 'export const details = 1;\n',
      'src/features/a/index.ts': "export { featureA } from './feature.ts';\n",
      'src/features/a/feature.ts': [
        "import { secret } from '../b/internal.ts';\n",
        "import { facade } from '../b';\n",
        "export const featureA = [secret, facade];\n",
      ].join(''),
      'src/features/b/index.ts': "export { internal as facade } from './internal.ts';\n",
      'src/features/b/internal.ts': 'export const internal = 1;\n',
      'src/components/Button.ts': 'export const Button = 1;\n',
      'src/shared/up.ts': "import { Button } from '../components/Button.ts';\nexport const up = Button;\n",
      'src/routes/details/deep.ts': "import { internal } from '../../features/b/internal.ts';\nexport const deep = internal;\n",
    });
    try {
      const hits = checkSpaImportBoundaries(ts, dir, 'src', {
        skipDirs: new Set(),
        allowedFiles: new Set(),
        allowedDirs: new Set(),
      });
      assert.ok(hits.some((h) => h.includes('src/main.ts:1: main.ts may import only app/')));
      assert.ok(hits.some((h) => h.includes('src/routes/home/homeView.ts:1: route-to-route import')));
      assert.ok(hits.some((h) => h.includes('src/features/a/feature.ts:1: deep cross-feature import')));
      assert.equal(hits.some((h) => h.includes('src/features/a/feature.ts:2:')), false);
      assert.ok(hits.some((h) => h.includes('src/shared/up.ts:1: upward layer import')));
      assert.ok(hits.some((h) => h.includes('src/routes/details/deep.ts:1: deep feature import')));
      assert.ok(hits.every((h) => h.includes('RFC-001-SPA-LAYER-BOUNDARIES')));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('honors rfc-allow on the previous line and ignores tests and non-relative imports', () => {
    const dir = writeRepo({
      'src/shared/ok.ts': [
        "import fs from 'node:fs';\n",
        '// rfc-allow RFC-001-SPA-LAYER-BOUNDARIES: deliberate test fixture import\n',
        "import { Button } from '../components/Button.ts';\n",
        'export const ok = [fs, Button];\n',
      ].join(''),
      'src/features/a/__tests__/feature.test.ts': "import { internal } from '../../b/internal.ts';\nexport const t = internal;\n",
      'src/components/Button.ts': 'export const Button = 1;\n',
      'src/features/b/internal.ts': 'export const internal = 1;\n',
    });
    try {
      const hits = checkSpaImportBoundaries(ts, dir, 'src', {
        skipDirs: new Set(),
        allowedFiles: new Set(),
        allowedDirs: new Set(),
      });
      assert.deepEqual(hits, []);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
