import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import type {
  EnvTier,
  EventBus,
  LoggerLike,
  PluginRegistry,
  ReactiveStore,
  Signal,
  TelemetryEnvelope,
} from '../index.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PKG_ROOT = path.resolve(__dirname, '../..');

describe('@build-once-spa/contracts package surface', () => {
  it('declares zero runtime dependencies, sideEffects: false, and all strict subpath exports', () => {
    const raw: unknown = JSON.parse(fs.readFileSync(path.join(PKG_ROOT, 'package.json'), 'utf8'));
    assert.ok(typeof raw === 'object' && raw !== null);
    assert.equal(Reflect.get(raw, 'name'), '@build-once-spa/contracts');
    assert.match(String(Reflect.get(raw, 'version')), /^\d+\.\d+\.\d+/);
    assert.equal(Reflect.get(raw, 'sideEffects'), false);
    assert.equal(Reflect.get(raw, 'dependencies'), undefined);

    const exportsMap = Reflect.get(raw, 'exports');
    assert.ok(typeof exportsMap === 'object' && exportsMap !== null);
    for (const subpath of ['.', './env', './logging', './events', './state', './plugins', './telemetry']) {
      const entry = Reflect.get(exportsMap, subpath);
      assert.ok(typeof entry === 'object' && entry !== null, `Missing export ${subpath}`);
      assert.ok(typeof Reflect.get(entry, 'types') === 'string');
      assert.ok(typeof Reflect.get(entry, 'import') === 'string');
    }
  });

  it('re-exports all core Tier-1 structural contracts cleanly from root barrel', async () => {
    const tier: EnvTier = 'production';
    const logger: LoggerLike = {
      debug: () => undefined,
      info: () => undefined,
      warn: () => undefined,
      error: () => undefined,
    };
    const bus: EventBus<{ ready: boolean }> = { emit: () => true };
    const sig: Signal<number> = { get: () => 1, subscribe: () => () => undefined };
    const store: ReactiveStore<{ count: number }> = {
      getState: () => ({ count: 1 }),
      setState: () => undefined,
      subscribe: () => () => undefined,
    };
    const registry: PluginRegistry = {
      register: () => undefined,
      get: () => undefined,
      list: () => [],
    };
    const envelope: TelemetryEnvelope<{ ok: boolean }> = {
      schemaVersion: '1.0',
      eventName: 'boot',
      timestampIso: '2026-01-01T00:00:00.000Z',
      envTier: tier,
      payload: { ok: true },
    };

    const runtimeModule = await import('../index.ts');
    assert.deepEqual(Object.keys(runtimeModule), []);
    assert.equal(sig.get(), 1);
    assert.equal(store.getState().count, 1);
    assert.equal(registry.list().length, 0);
    assert.equal(envelope.envTier, 'production');
    assert.equal(typeof logger.info, 'function');
    assert.equal(bus.emit('ready', true), true);
  });
});
