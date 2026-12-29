import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseCliArgs } from '#create-app/cliParser';

describe('parseCliArgs', () => {
  it('parses all supported flags and target directory', () => {
    const parsed = parseCliArgs([
      'my-app',
      '--framework', 'react',
      '--bundler', 'webpack',
      '--deploy', 'firebase',
      '--governance', 'minimal',
      '--agentic', 'base',
      '--name', 'custom-app',
      '--dry-run',
      '--json',
    ]);

    assert.equal(parsed.targetDir, 'my-app');
    assert.equal(parsed.dryRun, true);
    assert.equal(parsed.json, true);
    assert.equal(parsed.options.framework, 'react');
    assert.equal(parsed.options.bundler, 'webpack');
    assert.equal(parsed.options.deploy, 'firebase');
    assert.equal(parsed.options.governance, 'minimal');
    assert.equal(parsed.options.agentic, 'base');
    assert.equal(parsed.options.appName, 'custom-app');
  });

  it('rejects unknown flags and invalid enum values', () => {
    assert.throws(() => parseCliArgs(['--unknown']), /Unknown flag/);
    assert.throws(() => parseCliArgs(['--framework', 'svelte']), /Invalid --framework/);
    assert.throws(() => parseCliArgs(['--framework']), /requires a value/);
    assert.throws(() => parseCliArgs(['one', 'two']), /Unexpected positional/);
  });
});
