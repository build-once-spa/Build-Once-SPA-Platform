import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  BUILTIN_HARNESS_DESCRIPTORS,
  DEFAULT_HARNESS_CONFIG_REGISTRY,
  createHarnessConfigAdapter,
  createHarnessConfigRegistry,
} from '../adapters.ts';

describe('harnessConfig/adapters (#442)', () => {
  it('registers all 8 built-in harnesses including opencode and universal agents', () => {
    assert.equal(BUILTIN_HARNESS_DESCRIPTORS.length, 8);
    assert.equal(DEFAULT_HARNESS_CONFIG_REGISTRY.has('agy'), true);
    assert.equal(DEFAULT_HARNESS_CONFIG_REGISTRY.has('gemini-cli'), true);
    assert.equal(DEFAULT_HARNESS_CONFIG_REGISTRY.has('agents'), true);
    assert.equal(DEFAULT_HARNESS_CONFIG_REGISTRY.get('gemini-cli')?.descriptor.verbosityKey, 'ui.verbosity');

    const home = '/tmp/mock-home';
    const proj = '/tmp/mock-proj';
    const agy = DEFAULT_HARNESS_CONFIG_REGISTRY.get('agy');
    assert.ok(agy);
    assert.equal(agy.resolveConfigPath(home), path.resolve(home, '.gemini/antigravity-cli/settings.json'));
    assert.equal(agy.resolveSkillsDir(home), path.resolve(home, '.gemini/config/skills'));
    assert.equal(agy.isProtectedPath(agy.resolveConfigPath(home)), true);

    const opencode = DEFAULT_HARNESS_CONFIG_REGISTRY.get('opencode');
    assert.ok(opencode);
    assert.equal(opencode.isProtectedPath(opencode.resolveConfigPath(home)), false);
    assert.equal(opencode.resolveConfigPath(home, '/tmp/custom.json'), path.resolve('/tmp/custom.json'));
    assert.equal(opencode.resolveSkillsDir(home), path.resolve(home, '.config/opencode/skills'));
    assert.equal(opencode.resolveProjectSkillsDir(proj), path.resolve(proj, '.opencode/skills'));

    const agents = DEFAULT_HARNESS_CONFIG_REGISTRY.get('agents');
    assert.ok(agents);
    assert.equal(agents.resolveSkillsDir(home), path.resolve(home, '.agents/skills'));
    assert.equal(agents.resolveProjectSkillsDir(proj), path.resolve(proj, '.agents/skills'));
  });

  it('supports registering custom adapters without mutating the default registry', () => {
    const customDescriptor = {
      id: 'custom-harness',
      displayName: 'Custom Harness',
      configPath: '.custom/config.json',
      protectedPaths: [],
      skillsDir: '.custom/skills',
      verbosityKey: 'agent.verbosity',
      userHint: 'Set agent.verbosity=high',
    };

    const derived = DEFAULT_HARNESS_CONFIG_REGISTRY.register(customDescriptor);
    assert.equal(DEFAULT_HARNESS_CONFIG_REGISTRY.has('custom-harness'), false);
    assert.equal(derived.has('custom-harness'), true);

    const mutable = createHarnessConfigRegistry([]);
    const adapter = createHarnessConfigAdapter(customDescriptor);
    mutable.register(adapter);
    assert.equal(mutable.list().length, 1);
    assert.equal(mutable.get('custom-harness')?.descriptor.verbosityKey, 'agent.verbosity');
  });
});
