import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { DEFAULT_RUNTIME_ENGINES_CONFIG, DEFAULT_STRUCTURE_CONFIG } from '#config/defaults/structureDefaults.ts';
import type { ResolvedRuntimeEnginesPolicyConfig } from '#config/types/runtimeEnginesPolicy.ts';
import { checkRuntimeEngines } from '../runtimeEngineCheck.ts';

const withPolicy = (overrides: Partial<ResolvedRuntimeEnginesPolicyConfig> = {}) => ({
  ...DEFAULT_STRUCTURE_CONFIG,
  mode: 'enforce' as const,
  runtimeEngines: { ...DEFAULT_RUNTIME_ENGINES_CONFIG, enabled: true, ...overrides },
});

const writePkg = (dir: string, manifest: Record<string, unknown>, nodeSrc?: string): void => {
  fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify(manifest));
  fs.writeFileSync(path.join(dir, 'src', 'index.ts'), nodeSrc ?? 'export const ok = true;\n');
};

const withTempRepo = (fn: (dir: string) => void): void => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-v257-chk-'));
  try {
    fn(dir);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
};

describe('runtimeEngineCheck', () => {
  it('is opt-in disabled by default and passes when all 3 classes comply', () => {
    withTempRepo((dir) => {
      fs.writeFileSync(path.join(dir, '.nvmrc'), '22.18.0\n');
      fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({
        name: 'mono',
        private: true,
        engines: { node: '>=22.18.0' },
      }));
      assert.deepEqual(checkRuntimeEngines(dir, new Set(), DEFAULT_STRUCTURE_CONFIG), []);

      fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({
        name: 'mono', private: true, engines: { node: '>=22.18.0' },
        devEngines: { runtime: { name: 'node', version: '>=22.18.0', onFail: 'warn' } },
      }));
      writePkg(path.join(dir, 'packages', 'browser-lib'), { name: '@o/browser-lib' });
      writePkg(path.join(dir, 'packages', 'cli-tool'), {
        name: '@o/cli-tool',
        bin: { cli: './bin/cli.mjs' },
        engines: { node: '>=22.18.0' },
      });
      writePkg(path.join(dir, 'packages', 'cdk-helper'), { name: '@o/cdk-helper', engines: { node: '>=24.0.0' } }, "import path from 'node:path';\nexport const p = path;\n");
      assert.deepEqual(checkRuntimeEngines(dir, new Set(), withPolicy()), []);
    });
  });

  it('rejects upper-bound operators unless gypfile or nativeAddonAllowlist', () => {
    withTempRepo((dir) => {
      for (const bad of ['<23.0.0', '<=22.18.0', '^22.18.0', '~22.18.0', '22.x']) {
        writePkg(path.join(dir, 'packages', 'cli'), {
          name: '@o/cli',
          bin: './cli.mjs',
          engines: { node: bad },
        });
        assert.ok(checkRuntimeEngines(dir, new Set(), withPolicy()).some((h) => h.includes('RFC-001-NO-PURE-JS-ENGINE-UPPER-BOUND')));
      }
      fs.rmSync(path.join(dir, 'packages', 'cli'), { recursive: true, force: true });
      writePkg(path.join(dir, 'packages', 'native-gyp'), {
        name: '@o/native-gyp',
        gypfile: true,
        engines: { node: '>=22.18.0 <23.0.0' },
      });
      writePkg(path.join(dir, 'packages', 'native-allow'), {
        name: '@o/native-allow',
        bin: './cli.mjs',
        engines: { node: '>=22.18.0 <23.0.0' },
      });
      assert.deepEqual(checkRuntimeEngines(dir, new Set(), withPolicy({ nativeAddonAllowlist: ['@o/native-allow'] })), []);
    });
  });

  it('rejects odd-major and below-LTS floors and enforces Class B CLI minimum range', () => {
    withTempRepo((dir) => {
      writePkg(path.join(dir, 'packages', 'odd'), {
        name: '@o/odd',
        bin: './cli.mjs',
        engines: { node: '>=23.0.0' },
      });
      writePkg(path.join(dir, 'packages', 'old'), {
        name: '@o/old',
        bin: './cli.mjs',
        engines: { node: '>=20.0.0' },
      });
      writePkg(path.join(dir, 'packages', 'missing'), { name: '@o/missing', bin: './cli.mjs' });
      writePkg(path.join(dir, 'packages', 'low-minor'), {
        name: '@o/low-minor',
        bin: './cli.mjs',
        engines: { node: '>=22.0.0' },
      });
      const hits = checkRuntimeEngines(dir, new Set(), withPolicy());
      assert.ok(hits.some((h) => h.includes('odd major Node 23')));
      assert.ok(hits.some((h) => h.includes('below LTS major 22')));
      assert.ok(hits.some((h) => h.includes('Class B Node/CLI package must declare engines.node')));
      assert.ok(hits.some((h) => h.includes('below required CLI floor ">=22.18.0"')));
    });
  });

  it('forbids engines.node on Class A packages unless allowlisted in classAAllowEnginesPackages', () => {
    withTempRepo((dir) => {
      writePkg(path.join(dir, 'packages', 'vite'), { name: '@o/vite', engines: { node: '>=22.18.0' } });
      assert.ok(checkRuntimeEngines(dir, new Set(), withPolicy()).some((h) => h.includes('Class A browser/isomorphic package must omit engines.node')));
      assert.deepEqual(checkRuntimeEngines(dir, new Set(), withPolicy({ classAAllowEnginesPackages: ['@o/vite'] })), []);
    });
  });

  it('validates Class C private root devEngines.runtime alignment with .nvmrc', () => {
    withTempRepo((dir) => {
      fs.writeFileSync(path.join(dir, '.nvmrc'), '22.18.0\n');
      fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'mono', private: true }));
      assert.ok(checkRuntimeEngines(dir, new Set(), withPolicy()).some((h) => h.includes('must declare devEngines.runtime')));

      fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({
        name: 'mono',
        private: true,
        devEngines: { runtime: [{ name: 'node', version: '>=20.0.0' }] },
      }));
      assert.ok(checkRuntimeEngines(dir, new Set(), withPolicy()).some((h) => h.includes('must align with .nvmrc major 22')));
    });
  });
});
