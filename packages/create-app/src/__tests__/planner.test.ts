import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { planScaffold } from '#create-app/planner';
import { LIVING_TEMPLATE_PRESETS, resolveScaffoldOptions } from '#create-app/presets';

describe('resolveScaffoldOptions', () => {
  it('resolves defaults for each framework', () => {
    const reactCfg = resolveScaffoldOptions({ framework: 'react' });
    assert.equal(reactCfg.bundler, 'vite');
    assert.equal(reactCfg.governance, 'strict');

    const zeroDepCfg = resolveScaffoldOptions({ framework: 'zero-dep' });
    assert.equal(zeroDepCfg.bundler, 'tsc-esm');
    assert.equal(zeroDepCfg.agentic, 'none');
  });

  it('rejects unsupported framework/bundler combinations and missing framework', () => {
    assert.throws(() => resolveScaffoldOptions({}), /Missing required --framework/);
    assert.throws(() => resolveScaffoldOptions({ framework: 'react', bundler: 'tsc-esm' }), /not supported/);
  });
});

describe('planScaffold', () => {
  it('produces deterministic sorted files for react, vue, and zero-dep', () => {
    const reactPlan = planScaffold({ framework: 'react', appName: 'demo-react', bundler: 'vite' });
    const vuePlan = planScaffold({
      framework: 'vue',
      appName: 'demo-vue',
      bundler: 'webpack',
      deploy: 'aws-cdk',
    });
    const zeroPlan = planScaffold({
      framework: 'zero-dep',
      appName: 'demo-zero',
      bundler: 'tsc-esm',
      agentic: 'base',
    });

    const reactPaths = reactPlan.files.map((f) => f.path);
    assert.deepEqual(reactPaths, [...reactPaths].sort((a, b) => a.localeCompare(b)));
    assert.ok(reactPaths.includes('vite.config.ts'));
    assert.ok(reactPaths.includes('src/App.tsx'));
    assert.ok(reactPaths.includes('.github/PULL_REQUEST_TEMPLATE.md'));
    assert.ok(reactPaths.includes('.github/workflows/ci.yml'));
    assert.ok(reactPaths.includes('build-once-spa.config.ts'));
    assert.ok(reactPaths.includes('version.json'));

    const prTpl = reactPlan.files.find((f) => f.path === '.github/PULL_REQUEST_TEMPLATE.md')?.content ?? '';
    assert.ok(prTpl.indexOf('## Linked Issue / Ticket') < prTpl.indexOf('## Overview'));
    assert.ok(prTpl.indexOf('## Overview') < prTpl.indexOf('## PR Checklist'));
    assert.ok(prTpl.indexOf('## PR Checklist') < prTpl.indexOf('## Operational Readiness Checklist'));

    const ciYaml = reactPlan.files.find((f) => f.path === '.github/workflows/ci.yml')?.content ?? '';
    assert.match(ciYaml, /reusable-pr-merge-gate\.yml@main/);

    const vuePaths = vuePlan.files.map((f) => f.path);
    assert.ok(vuePaths.includes('webpack.config.mjs'));
    assert.ok(vuePaths.includes('src/App.vue'));
    assert.ok(vuePaths.includes('.github/workflows/deploy.yml'));

    const vuePkg = JSON.parse(vuePlan.files.find((f) => f.path === 'package.json')?.content ?? '{}');
    assert.ok(vuePkg.devDependencies['@build-once-spa/cdk-spa-preview']);
    assert.ok(vuePkg.devDependencies['@build-once-spa/webpack']);

    const zeroPaths = zeroPlan.files.map((f) => f.path);
    assert.ok(zeroPaths.includes('src/appShell.ts'));
    assert.ok(zeroPaths.includes('.agentic/config.json'));
    const zeroPkg = JSON.parse(zeroPlan.files.find((f) => f.path === 'package.json')?.content ?? '{}');
    assert.equal(zeroPkg.dependencies.react, undefined);
    assert.equal(zeroPkg.dependencies.vue, undefined);
    assert.ok(zeroPkg.dependencies['@build-once-spa/runtime-base-path']);
    assert.ok(zeroPkg.dependencies['@build-once-spa/client-router']);
  });

  it('plans all 3 canonical living template presets', () => {
    for (const presetId of Object.keys(LIVING_TEMPLATE_PRESETS) as Array<keyof typeof LIVING_TEMPLATE_PRESETS>) {
      const plan = planScaffold({ preset: presetId });
      assert.equal(plan.config.preset, presetId);
      assert.equal(plan.config.appName, presetId);
      const versionJson = JSON.parse(plan.files.find((f) => f.path === 'version.json')?.content ?? '{}');
      assert.equal(versionJson.app, presetId);
    }
  });
});
