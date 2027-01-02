import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

describe('@build-once-spa/math Wave-0 barrel & zero-dependency contract', () => {
  it('re-exports subpath symbols and maintains zero runtime dependencies', async () => {
    const barrel: Record<string, unknown> = await import('../index.ts');
    for (const sym of [
      'clamp',
      'directionalDistance',
      'computeVirtualWindowRange',
      'sampleBeta',
      'createContinuousQuantizer',
      'createUniformQuantizer',
    ]) {
      assert.equal(typeof barrel[sym], 'function');
    }

    const pkgRoot = path.resolve(import.meta.dirname, '..', '..');
    const pkgJson: unknown = JSON.parse(fs.readFileSync(path.join(pkgRoot, 'package.json'), 'utf8'));
    assert.equal(Reflect.get(pkgJson as object, 'name'), '@build-once-spa/math');
    assert.equal(Reflect.get(pkgJson as object, 'private'), false);
    assert.equal(Reflect.get(pkgJson as object, 'sideEffects'), false);
    assert.equal(Reflect.get(pkgJson as object, 'dependencies'), undefined);

    const exportsMap = Reflect.get(pkgJson as object, 'exports') as Record<string, unknown>;
    for (const sub of [
      '.',
      './scalar',
      './geometry',
      './scroll',
      './stats',
      './quantize',
    ]) {
      assert.ok(exportsMap[sub], `Missing export ${sub}`);
    }
  });
});
