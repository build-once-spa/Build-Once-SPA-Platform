import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import {
  UnknownRegistryKeyError,
  assertSpanCoverage,
  checkSpanCoverage,
} from '../spanCoverage.ts';
import { checkTotalCoupledRegistries } from '../totalCoupledRegistriesCheck.ts';

const withTempProject = (files: Record<string, string>, fn: (dir: string) => void): void => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-coupled-'));
  try {
    for (const [rel, content] of Object.entries(files)) {
      const abs = path.join(dir, rel);
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      fs.writeFileSync(abs, content, 'utf8');
    }
    fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
};

describe('spanCoverage runtime helpers', () => {
  it('passes when primary and companion registries share the exact same keys', () => {
    const res = checkSpanCoverage({ home: 1, settings: 2 }, { home: 'a', settings: 'b' });
    assert.equal(res.ok, true);
    assert.equal(res.primaryCount, 2);
    assert.equal(res.companionCount, 2);
    assert.deepEqual(res.mismatch, { missingInCompanion: [], extraInCompanion: [] });
    assert.doesNotThrow(() => assertSpanCoverage('routes', { home: 1 }, { home: 'a' }));
  });

  it('throws descriptive error on missing or extra keys', () => {
    assert.throws(
      () => assertSpanCoverage('routes', { home: 1, about: 2 }, { home: 'a', extra: 'b' }),
      /CoupledSpan "routes" totality violation: missing in companion: \[about\]; extra in companion: \[extra\]/,
    );
  });

  it('exposes typed UnknownRegistryKeyError', () => {
    const err = new UnknownRegistryKeyError('viewRegistry', 'unknown');
    assert.equal(err.name, 'UnknownRegistryKeyError');
    assert.equal(err.registryName, 'viewRegistry');
    assert.equal(err.key, 'unknown');
  });
});

describe('checkTotalCoupledRegistries', () => {
  it('allows coupled generic <TKey> signatures and assertSpanCoverage-guarded composition', () => {
    withTempProject(
      {
        'src/boot.ts': `
          export function mountApp<TKey extends string>(
            routes: Record<TKey, { path: string }>,
            viewRegistry: Record<TKey, () => void>,
          ) {
            return { routes, viewRegistry };
          }
          export const mountGuarded = (
            routes: Record<string, unknown>,
            viewRegistry: Record<string, unknown>,
          ) => {
            assertSpanCoverage('routes', routes, viewRegistry);
            return { routes, viewRegistry };
          };
          export function resolveView(key: string, views: Record<string, () => void>) {
            const view = views[key];
            if (!view) throw new UnknownRegistryKeyError('views', key);
            return view;
          }
        `,
      },
      (dir) => {
        const res = checkTotalCoupledRegistries(ts, dir, { mode: 'enforce' });
        assert.deepEqual(res.violations, []);
        assert.deepEqual(res.warnings, []);
        assert.equal(res.filesChecked, 1);
      },
    );
  });

  it('flags uncoupled paired-registry composition and silent fallbacks across off/warn/enforce', () => {
    withTempProject(
      {
        'src/bad.ts': `
          export function createRouter(
            routes: Record<string, unknown>,
            viewRegistry: Record<string, unknown>,
          ) {
            return { routes, viewRegistry };
          }
          export function resolveLoader(key: string, core: { home: () => void }) {
            if (!key) return core.home;
            return core.home;
          }
          export const resolveHandler = (key: string, handlers: Record<string, () => void>) =>
            handlers[key] ?? handlers.default;
        `,
      },
      (dir) => {
        const offRes = checkTotalCoupledRegistries(ts, dir, { mode: 'off' });
        assert.equal(offRes.filesChecked, 0);
        assert.deepEqual(offRes.warnings, []);
        assert.deepEqual(offRes.violations, []);

        const warnRes = checkTotalCoupledRegistries(ts, dir, { mode: 'warn' });
        assert.equal(warnRes.violations.length, 0);
        assert.equal(warnRes.warnings.length, 4);
        assert.ok(warnRes.warnings.some((w) => w.includes('createRouter') && w.includes('RFC-001-TOTAL-COUPLED-REGISTRIES')));
        assert.ok(warnRes.warnings.some((w) => w.includes('resolveLoader') && w.includes('core.home')));
        assert.ok(warnRes.warnings.some((w) => w.includes('resolveHandler') && w.includes('handlers.default')));

        const enforceRes = checkTotalCoupledRegistries(ts, dir, { mode: 'enforce' });
        assert.equal(enforceRes.warnings.length, 0);
        assert.equal(enforceRes.violations.length, 4);
      },
    );
  });
});
