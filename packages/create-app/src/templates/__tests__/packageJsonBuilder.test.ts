import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildPackageJson } from '#create-app/templates/packageJsonBuilder';

describe('packageJsonBuilder', () => {
  it('wires framework, bundler, and deploy dependencies deterministically', () => {
    const pkg = JSON.parse(
      buildPackageJson({
        appName: 'pkg-demo',
        framework: 'react',
        bundler: 'vite',
        deploy: 'aws-cdk',
        governance: 'strict',
        agentic: 'none',
      }),
    );
    assert.equal(pkg.name, 'pkg-demo');
    assert.ok(pkg.dependencies['@build-once-spa/react']);
    assert.ok(pkg.devDependencies['@build-once-spa/vite']);
    assert.ok(pkg.devDependencies['@build-once-spa/cdk-spa-preview']);
  });
});
