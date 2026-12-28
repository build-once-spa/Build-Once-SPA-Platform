import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { PluginContext, PluginLifecycle, PluginRegistry } from '../index.ts';

describe('@build-once-spa/contracts/plugins', () => {
  it('supports PluginRegistry registration, lookup, and lifecycle execution', async () => {
    const entries = new Map<string, PluginLifecycle>();
    const registry: PluginRegistry = {
      register: (plugin) => { entries.set(plugin.id, plugin); },
      unregister: (id) => entries.delete(id),
      get: (id) => entries.get(id),
      list: () => [...entries.values()],
    };

    let setupTier: string | undefined;
    const plugin: PluginLifecycle = {
      id: 'audit-plugin',
      version: '1.0.0',
      setup: (ctx: PluginContext) => { setupTier = ctx.envTier; },
    };

    registry.register(plugin);
    await registry.get('audit-plugin')?.setup({ envTier: 'production' });
    assert.equal(setupTier, 'production');
    assert.equal(registry.list().length, 1);
    assert.equal(registry.unregister?.('audit-plugin'), true);
    assert.equal(registry.list().length, 0);
  });
});
