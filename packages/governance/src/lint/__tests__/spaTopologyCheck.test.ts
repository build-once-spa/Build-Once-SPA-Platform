import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { DEFAULT_SPA_SRC_TOPOLOGY_CONFIG, DEFAULT_STRUCTURE_CONFIG } from '#config/defaults/lintDefaults.ts';
import { dispatchGovernanceCli } from '#cli/core/router.ts';
import { runRfcLint, type RfcLintReport } from '#lint/rfcLint.ts';
import { checkSpaSrcTopology } from '../spaTopologyCheck.ts';

function writeRepo(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-spa-topology-'));
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(dir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content, 'utf8');
  }
  return dir;
}

describe('spaTopologyCheck', () => {
  it('passes a canonical app layout with route/feature barrels, façade imports, and colocated tests', () => {
    const dir = writeRepo({
      'src/index.ts': "export { createApp } from './app/app.ts';\n",
      'src/main.ts': "import { createApp } from './app/app.ts';\ncreateApp();\n",
      'src/app/app.ts': "/** App factory. */\nexport function createApp(): string { return 'app'; }\n",
      'src/routes/home/index.ts': "export { renderHome } from './homeView.ts';\n",
      'src/routes/home/homeView.ts': [
        "import { feature } from '../../features/counter';\n",
        '/** Home route. */\n',
        "export function renderHome(): string { return feature(); }\n",
      ].join(''),
      'src/features/counter/index.ts': "export { feature } from './feature.ts';\n",
      'src/features/counter/feature.ts': [
        "import { util } from '../../components/Button.ts';\n",
        '/** Counter feature. */\n',
        "export function feature(): string { return util(); }\n",
      ].join(''),
      'src/components/Button.ts': "import { util } from '../shared/utils/util.ts';\n/** Button. */\nexport function Button(): string { return util(); }\n",
      'src/shared/utils/util.ts': "/** Util. */\nexport function util(): string { return 'ok'; }\n",
      'src/__tests__/appIntegration.test.ts': "import { createApp } from '../app/app.ts';\nexport const value = createApp();\n",
      'src/features/counter/__tests__/feature.test.ts': "import { feature } from '../feature.ts';\nexport const value = feature();\n",
    });
    try {
      const hits = checkSpaSrcTopology(ts, dir, { ...DEFAULT_SPA_SRC_TOPOLOGY_CONFIG, mode: 'enforce' });
      assert.deepEqual(hits, []);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('reports root file, unknown dir, missing entries, missing route/feature barrels, deep cross-feature, and upward imports', () => {
    const dir = writeRepo({
      'src/portalApp.ts': 'export const portalApp = true;\n',
      'src/abac/index.ts': 'export const abac = true;\n',
      'src/routes/home/view.ts': 'export const view = true;\n',
      'src/features/codec/feature.ts': 'export const codec = true;\n',
      'src/features/a/index.ts': "export { featureA } from './feature.ts';\n",
      'src/features/a/feature.ts': "/** A. */\nimport { secret } from '../b/internal.ts';\nexport const featureA = secret;\n",
      'src/features/b/index.ts': "export { internal } from './internal.ts';\n",
      'src/features/b/internal.ts': '/** Internal. */\nexport const internal = 1;\n',
      'src/shared/bad.ts': "/** Bad. */\nimport { featureA } from '../features/a/index.ts';\nexport const bad = featureA;\n",
    });
    try {
      const hits = checkSpaSrcTopology(ts, dir, { ...DEFAULT_SPA_SRC_TOPOLOGY_CONFIG, mode: 'enforce' });
      assert.ok(hits.some((h) => h === 'src/portalApp.ts:1: root file "portalApp.ts" is outside the SPA src root file allowlist (RFC-001-SPA-SRC-TOPOLOGY)'));
      assert.ok(hits.some((h) => h.startsWith('src/abac:1: unknown top-level directory')));
      assert.ok(hits.some((h) => h.startsWith('src/index.ts:1: missing required SPA entry file index.ts')));
      assert.ok(hits.some((h) => h.startsWith('src/main.ts:1: missing required SPA entry file main.ts')));
      assert.ok(hits.some((h) => h.startsWith('src/routes/home/index.ts:1: missing route barrel index.ts')));
      assert.ok(hits.some((h) => h.startsWith('src/features/codec/index.ts:1: missing feature barrel index.ts')));
      assert.ok(hits.some((h) => h.includes('src/features/a/feature.ts:2: deep cross-feature import')));
      assert.ok(hits.some((h) => h.includes('src/shared/bad.ts:2: upward layer import')));
      assert.ok(hits.some((h) => h.includes('RFC-001-SPA-SRC-TOPOLOGY')));
      assert.ok(hits.some((h) => h.includes('RFC-001-SPA-LAYER-BOUNDARIES')));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('routes off silently, audit to warnings without failing, and enforce to failing violations', async () => {
    const dir = writeRepo({
      'src/portalApp.ts': '/** Root file. */\nexport const portalApp = true;\n',
    });
    try {
      const off = await runRfcLint({ rootDir: dir, structure: { ...DEFAULT_STRUCTURE_CONFIG, mode: 'off' } });
      assert.equal(off.ok, true);
      assert.equal(off.violations.some((v) => v.includes('RFC-001-SPA-')), false);
      assert.equal(off.warnings, undefined);

      const audit = await runRfcLint({
        rootDir: dir,
        structure: {
          ...DEFAULT_STRUCTURE_CONFIG,
          mode: 'off',
          spaSrcTopology: { ...DEFAULT_SPA_SRC_TOPOLOGY_CONFIG, mode: 'audit' },
        },
      });
      assert.equal(audit.ok, true);
      assert.equal(audit.violations.some((v) => v.includes('RFC-001-SPA-')), false);
      assert.ok((audit.warnings ?? []).some((v) => v.includes('RFC-001-SPA-SRC-TOPOLOGY')));

      const enforce = await runRfcLint({
        rootDir: dir,
        structure: {
          ...DEFAULT_STRUCTURE_CONFIG,
          mode: 'off',
          spaSrcTopology: { ...DEFAULT_SPA_SRC_TOPOLOGY_CONFIG, mode: 'enforce' },
        },
      });
      assert.equal(enforce.ok, false);
      assert.ok(enforce.violations.some((v) => v.includes('src/portalApp.ts:1:')));
      assert.ok(enforce.violations.some((v) => v.includes('RFC-001-SPA-SRC-TOPOLOGY')));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('fails closed through the CLI in enforce mode and stays green in audit mode', async () => {
    const dir = writeRepo({
      'src/portalApp.ts': '/** Root file. */\nexport const portalApp = true;\n',
      'build-once-spa.config.json': JSON.stringify({
        lint: { structure: { mode: 'off', spaSrcTopology: { mode: 'enforce' } } },
      }),
    });
    try {
      const fail = await dispatchGovernanceCli(['lint', '--root', dir]);
      assert.equal(fail.ok, false);
      assert.equal(fail.statusCode, 422);
      const failData = fail.body.data as RfcLintReport;
      assert.ok(failData.violations.some((v) => v.includes('RFC-001-SPA-SRC-TOPOLOGY')));

      fs.writeFileSync(
        path.join(dir, 'build-once-spa.config.json'),
        JSON.stringify({ lint: { structure: { mode: 'off', spaSrcTopology: { mode: 'audit' } } } }),
        'utf8',
      );
      const pass = await dispatchGovernanceCli(['lint', '--root', dir]);
      assert.equal(pass.ok, true);
      assert.equal(pass.statusCode, 200);
      const passData = pass.body.data as RfcLintReport;
      assert.equal(passData.violations.some((v) => v.includes('RFC-001-SPA-')), false);
      assert.ok((passData.warnings ?? []).some((v) => v.includes('RFC-001-SPA-SRC-TOPOLOGY')));

      const compactPass = await dispatchGovernanceCli(['lint', '--root', dir, '--compact']);
      assert.equal(compactPass.ok, true);
      assert.match(compactPass.rawText ?? '', /^PASS lint: 0 violations \(\d+ files, \d+ warning\(s\)\)$/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
